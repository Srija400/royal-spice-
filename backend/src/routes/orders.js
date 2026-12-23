
const router = require('express').Router();
const db = require('../config/db');
const crypto = require('crypto');
const { auth, allow } = require('../middleware/auth');

// ========================================
// SOCKET HELPERS (live toaster notifications)
// ========================================

function emitTo(req, rooms, event, payload) {
  try {
    const io = req.app.get('io');
    if (!io) return;

    let target = io;
    for (const room of rooms) {
      target = target.to(room);
    }

    target.emit(event, payload);
  } catch (error) {
    console.error('Socket emit error:', error.message);
  }
}

const STATUS_MESSAGES = {
  PLACED: 'Your order has been placed.',
  ACCEPTED: 'Great news! Your order has been accepted by Royal Spice.',
  PREPARING: 'Our chefs are preparing your food.',
  READY: 'Your order is ready.',
  OUT_FOR_DELIVERY: 'Your order is out for delivery.',
  DELIVERED: 'Your order has been delivered. Enjoy your meal!',
  CANCELLED: 'Sorry, your order has been cancelled.'
};

function notifyNewOrder(req, order) {
  emitTo(req, ['role:admin', 'role:super_admin', ...(order.order_type === 'Delivery' ? ['role:delivery'] : [])], 'order:new', {
    orderId: Number(order.id),
    total: Number(order.total),
    orderType: order.order_type,
    paymentMethod: order.payment_method,
    message: `New order #${order.id} received`
  });
}

// Delivery staff may only share GPS for ONE order at a time.
// An order is "on trip" once it has GPS samples while still OUT_FOR_DELIVERY.
async function findActiveTripOrder(deliveryUserId) {
  const [rows] = await db.query(
    `SELECT o.id AS order_id
     FROM orders o
     JOIN delivery_locations dl
       ON dl.order_id = o.id AND dl.delivery_user_id = o.delivery_user_id
     WHERE o.delivery_user_id = ?
       AND o.status = 'OUT_FOR_DELIVERY'
     GROUP BY o.id
     ORDER BY MAX(dl.id) DESC
     LIMIT 1`,
    [deliveryUserId]
  );

  return rows[0]?.order_id || null;
}

// ========================================
// CREATE NEW ORDER
// ========================================

router.post('/', auth, allow('user'), async (req, res) => {
  const {
    items,
    total,
    paymentMethod,
    deliveryAddress,
    orderType
  } = req.body;

  const methods = [
    'COD',
    'UPI_DEMO',
    'CARD_DEMO',
    'NETBANKING_DEMO'
  ];

  const validOrderTypes = ['Delivery', 'Pickup', 'Dine-in'];

  if (
    !Array.isArray(items) ||
    !items.length ||
    !methods.includes(paymentMethod) ||
    !Number.isFinite(Number(total)) ||
    Number(total) <= 0 ||
    (orderType && !validOrderTypes.includes(orderType))
  ) {
    return res.status(400).json({
      message: 'Valid cart items, total, payment method and order type required'
    });
  }

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO orders
      (
        user_id, total, payment_method, payment_status,
        delivery_address, order_type, status
      )
      VALUES (?, ?, ?, 'PENDING', ?, ?, 'PLACED')`,
      [
        req.user.id,
        total,
        paymentMethod,
        deliveryAddress || '',
        orderType || 'Delivery'
      ]
    );

    const orderId = result.insertId;

    for (const item of items) {
      if (
        !item.name ||
        !Number.isFinite(Number(item.price)) ||
        Number(item.price) < 0 ||
        !Number.isInteger(Number(item.qty)) ||
        Number(item.qty) < 1
      ) {
        throw new Error('Invalid order item');
      }

      await conn.query(
        `INSERT INTO order_items
        (order_id, menu_item_id, item_name, unit_price, quantity)
        VALUES (?, ?, ?, ?, ?)`,
        [
          orderId,
          item.id || null,
          item.name,
          item.price,
          item.qty
        ]
      );
    }

    let transactionId = null;

    if (paymentMethod !== 'COD') {
      transactionId = 'DEMO-' + crypto.randomUUID();

      await conn.query(
        `INSERT INTO payment_transactions
        (order_id, transaction_id, payment_method, amount, payment_status)
        VALUES (?, ?, ?, ?, 'PENDING')`,
        [orderId, transactionId, paymentMethod, total]
      );
    }

    await conn.commit();

    if (paymentMethod === 'COD') {
      notifyNewOrder(req, {
        id: orderId,
        total,
        order_type: orderType || 'Delivery',
        payment_method: paymentMethod
      });
    }

    return res.status(201).json({
      message: 'Order placed successfully',
      orderId,
      paymentStatus: 'PENDING',
      transactionId
    });

  } catch (error) {
    await conn.rollback();
    console.error('Create order error:', error);

    return res.status(500).json({
      message: 'Could not place order',
      error: error.message
    });

  } finally {
    conn.release();
  }
});


// ========================================
// COMPLETE DEMO PAYMENT
// ========================================

router.post('/:id/payment/complete', auth, allow('user'), async (req, res) => {
  const { result } = req.body;

  if (!['SUCCESS', 'FAILED'].includes(result)) {
    return res.status(400).json({
      message: 'Invalid demo payment result'
    });
  }

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [orders] = await conn.query(
      `SELECT * FROM orders
       WHERE id = ? AND user_id = ?
       FOR UPDATE`,
      [req.params.id, req.user.id]
    );

    if (!orders.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    if (order.payment_method === 'COD') {
      await conn.rollback();
      return res.status(400).json({
        message: 'COD orders do not require online payment'
      });
    }

    if (order.payment_status !== 'PENDING') {
      await conn.rollback();
      return res.status(400).json({
        message: 'Payment is not pending'
      });
    }

    const [transactions] = await conn.query(
      `SELECT * FROM payment_transactions
       WHERE order_id = ?
       ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [order.id]
    );

    if (!transactions.length) {
      await conn.rollback();
      return res.status(404).json({
        message: 'Payment transaction not found'
      });
    }

    await conn.query(
      `UPDATE payment_transactions
       SET payment_status = ? WHERE id = ?`,
      [result, transactions[0].id]
    );

    await conn.query(
      `UPDATE orders SET payment_status = ? WHERE id = ?`,
      [result, order.id]
    );

    await conn.commit();

    if (result === 'SUCCESS') {
      notifyNewOrder(req, order);
    }

    return res.json({
      message: result === 'SUCCESS'
        ? 'Demo payment successful'
        : 'Demo payment failed',
      orderId: order.id,
      transactionId: transactions[0].transaction_id,
      paymentStatus: result
    });

  } catch (error) {
    await conn.rollback();
    console.error('Payment processing error:', error);

    return res.status(500).json({
      message: 'Payment processing failed'
    });

  } finally {
    conn.release();
  }
});


// ========================================
// RETRY FAILED DEMO PAYMENT
// ========================================

router.post('/:id/payment/retry', auth, allow('user'), async (req, res) => {
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [orders] = await conn.query(
      `SELECT * FROM orders
       WHERE id = ? AND user_id = ?
       FOR UPDATE`,
      [req.params.id, req.user.id]
    );

    if (!orders.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    if (
      order.payment_method === 'COD' ||
      order.payment_status !== 'FAILED'
    ) {
      await conn.rollback();
      return res.status(400).json({
        message: 'This payment cannot be retried'
      });
    }

    const transactionId = 'DEMO-' + crypto.randomUUID();

    await conn.query(
      `INSERT INTO payment_transactions
       (order_id, transaction_id, payment_method, amount, payment_status)
       VALUES (?, ?, ?, ?, 'PENDING')`,
      [order.id, transactionId, order.payment_method, order.total]
    );

    await conn.query(
      `UPDATE orders SET payment_status = 'PENDING' WHERE id = ?`,
      [order.id]
    );

    await conn.commit();

    return res.json({
      message: 'New demo payment attempt created',
      orderId: order.id,
      transactionId,
      paymentStatus: 'PENDING'
    });

  } catch (error) {
    await conn.rollback();
    console.error('Payment retry error:', error);

    return res.status(500).json({
      message: 'Could not retry payment'
    });

  } finally {
    conn.release();
  }
});


// ========================================
// CUSTOMER ORDER HISTORY
// ========================================

router.get('/mine', auth, allow('user'), async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
        o.*,
        (
          SELECT JSON_ARRAYAGG(
            JSON_OBJECT(
              'name', oi.item_name,
              'price', oi.unit_price,
              'qty', oi.quantity
            )
          )
          FROM order_items oi
          WHERE oi.order_id = o.id
        ) AS items
       FROM orders o
       WHERE o.user_id = ?
       ORDER BY o.created_at DESC`,
      [req.user.id]
    );

    return res.json(rows);

  } catch (error) {
    console.error('Customer order history error:', error);
    return res.status(500).json({
      message: 'Unable to load order history'
    });
  }
});

// ========================================
// ADMIN ORDER LIST
// ========================================

router.get('/', auth, allow('admin'), async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
        o.*,
        u.name AS customer_name,
        u.phone AS customer_phone
       FROM orders o
       JOIN users u ON u.id = o.user_id
       WHERE (
         o.status = 'CANCELLED'
         OR o.payment_method = 'COD'
         OR o.payment_status = 'SUCCESS'
       )
       ORDER BY o.created_at DESC`
    );

    for (const order of rows) {
      const [items] = await db.query(
        `SELECT
          item_name AS name,
          unit_price AS price,
          quantity AS qty
         FROM order_items
         WHERE order_id = ?`,
        [order.id]
      );

      order.items = items;
    }

    return res.json(rows);

  } catch (error) {
    console.error('Admin order list error:', error);
    return res.status(500).json({
      message: 'Unable to load orders'
    });
  }
});


// ========================================
// DELIVERY PERSON ORDER LIST
// ========================================

router.get('/delivery', auth, allow('delivery'), async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
        o.*,
        u.name AS customer_name,
        u.phone AS customer_phone,
        (
          SELECT MAX(dl.id)
          FROM delivery_locations dl
          WHERE dl.order_id = o.id
            AND dl.delivery_user_id = ?
        ) AS last_gps_id
       FROM orders o
       JOIN users u ON u.id = o.user_id
       WHERE o.order_type = 'Delivery'
         AND o.status IN ('PLACED','ACCEPTED','PREPARING','READY','OUT_FOR_DELIVERY')
         AND (o.payment_method = 'COD' OR o.payment_status = 'SUCCESS')
         AND (
           o.delivery_user_id IS NULL
           OR o.delivery_user_id = ?
         )
       ORDER BY
         CASE WHEN o.delivery_user_id = ? THEN 0 ELSE 1 END,
         o.created_at ASC`,
      [req.user.id, req.user.id, req.user.id]
    );

    for (const order of rows) {
      const [items] = await db.query(
        `SELECT
          item_name AS name,
          unit_price AS price,
          quantity AS qty
         FROM order_items
         WHERE order_id = ?`,
        [order.id]
      );

      order.items = items;
    }

    return res.json(rows);

  } catch (error) {
    console.error('Delivery order list error:', error);
    return res.status(500).json({
      message: 'Unable to load delivery orders'
    });
  }
});


// ========================================
// ADMIN ORDER STATUS UPDATE
// ========================================

router.patch('/:id/status', auth, allow('admin'), async (req, res) => {
  const conn = await db.getConnection();

  try {
    const { status } = req.body;
    const { id } = req.params;

    const transitions = {
      PLACED: ['ACCEPTED', 'CANCELLED'],
      ACCEPTED: ['PREPARING', 'CANCELLED'],
      PREPARING: ['READY', 'CANCELLED'],
      READY: ['OUT_FOR_DELIVERY', 'CANCELLED'],
      OUT_FOR_DELIVERY: [],
      DELIVERED: [],
      CANCELLED: []
    };

    const allowedStatuses = [
      'ACCEPTED',
      'PREPARING',
      'READY',
      'OUT_FOR_DELIVERY',
      'CANCELLED'
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid admin order status'
      });
    }

    await conn.beginTransaction();

    const [orders] = await conn.query(
      `SELECT * FROM orders WHERE id = ? FOR UPDATE`,
      [id]
    );

    if (!orders.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orders[0];

    if (!transitions[order.status]?.includes(status)) {
      await conn.rollback();
      return res.status(400).json({
        message: `Cannot change order from ${order.status} to ${status}`
      });
    }

    if (
      order.payment_method !== 'COD' &&
      order.payment_status !== 'SUCCESS'
    ) {
      await conn.rollback();
      return res.status(400).json({
        message: 'Online payment must be successful before processing'
      });
    }

    await conn.query(
      `UPDATE orders SET status = ? WHERE id = ?`,
      [status, id]
    );

    await conn.commit();

    emitTo(
      req,
      [
        `tracking:order:${id}`,
        `user:${order.user_id}`,
        'tracking:super-admin'
      ],
      'order:status',
      {
        orderId: Number(id),
        status,
        message:
          STATUS_MESSAGES[status] ||
          `Your order is now ${status.replaceAll('_', ' ')}`
      }
    );

    // New job for the delivery team
    if (status === 'OUT_FOR_DELIVERY') {
      emitTo(req, ['role:delivery'], 'delivery:new-order', {
        orderId: Number(id),
        address: order.delivery_address || '',
        message: `New delivery order #${id} is available`
      });
    }

    return res.json({
      message: 'Order status updated successfully',
      orderId: Number(id),
      status
    });

  } catch (error) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      console.error(rollbackError);
    }

    console.error('Order status update error:', error);
    return res.status(500).json({
      message: 'Unable to update order status'
    });

  } finally {
    conn.release();
  }
});


// ========================================
// DELIVERY PERSON ACCEPTS ORDER
// ========================================

router.patch('/:id/accept', auth, allow('delivery'), async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query(
      `UPDATE orders
       SET delivery_user_id = ?,
           delivery_accepted_at = NOW()
       WHERE id = ?
         AND order_type = 'Delivery'
         AND status IN ('PLACED','ACCEPTED','PREPARING','READY','OUT_FOR_DELIVERY')
         AND (payment_method = 'COD' OR payment_status = 'SUCCESS')
         AND delivery_user_id IS NULL`,
      [req.user.id, id]
    );

    if (!result.affectedRows) {
      return res.status(409).json({
        message: 'This order is already accepted or unavailable'
      });
    }

    const [rows] = await db.query(
      `SELECT
        o.id AS order_id,
        o.user_id AS customer_id,
        o.status,
        o.delivery_accepted_at,
        u.id AS delivery_user_id,
        u.name AS delivery_person,
        u.phone AS delivery_phone
       FROM orders o
       JOIN users u ON u.id = o.delivery_user_id
       WHERE o.id = ?`,
      [id]
    );

    const accepted = rows[0];

    if (accepted) {
      emitTo(
        req,
        [
          `user:${accepted.customer_id}`,
          `tracking:order:${id}`,
          'tracking:super-admin'
        ],
        'delivery:accepted',
        {
          orderId: Number(id),
          deliveryPerson: accepted.delivery_person,
          deliveryPhone: accepted.delivery_phone,
          message: `${accepted.delivery_person} accepted your delivery`
        }
      );

      // Other delivery staff should refresh their available list
      emitTo(req, ['role:delivery'], 'delivery:order-taken', {
        orderId: Number(id),
        byUserId: req.user.id
      });
    }

    return res.json({
      message: 'Order accepted successfully',
      order: rows[0]
    });

  } catch (error) {
    console.error('Delivery acceptance error:', error);
    return res.status(500).json({
      message: 'Unable to accept order'
    });
  }
});


// ========================================
// DELIVERY PERSON MARKS ORDER DELIVERED
// ========================================

router.patch('/:id/delivered', auth, allow('delivery'), async (req, res) => {
  try {
    const [result] = await db.query(
      `UPDATE orders
       SET status = 'DELIVERED',
           delivered_at = NOW()
       WHERE id = ?
         AND delivery_user_id = ?
         AND status = 'OUT_FOR_DELIVERY'`,
      [req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      return res.status(400).json({
        message: 'Order is not assigned to you or is already completed'
      });
    }

    const [[deliveredOrder]] = await db.query(
      'SELECT user_id FROM orders WHERE id = ?',
      [req.params.id]
    );

    const completedData = {
      orderId: Number(req.params.id),
      status: 'DELIVERED'
    };

    emitTo(
      req,
      ['tracking:super-admin', `tracking:order:${req.params.id}`],
      'delivery:completed',
      completedData
    );

    emitTo(
      req,
      [`tracking:order:${req.params.id}`],
      'delivery:tracking-stopped',
      completedData
    );

    emitTo(
      req,
      [
        `user:${deliveredOrder?.user_id}`,
        `tracking:order:${req.params.id}`,
        'tracking:super-admin'
      ],
      'order:status',
      {
        ...completedData,
        message: STATUS_MESSAGES.DELIVERED
      }
    );

    return res.json({
      message: 'Order delivered successfully',
      orderId: Number(req.params.id),
      status: 'DELIVERED'
    });

  } catch (error) {
    console.error('Delivery completion error:', error);
    return res.status(500).json({
      message: 'Unable to complete delivery'
    });
  }
});

// ========================================
// SUPER ADMIN - ALL ACTIVE DELIVERY LOCATIONS
// ========================================

router.get('/tracking/active', auth, allow('super_admin'), async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        o.id AS order_id,
        o.status,
        o.order_type,
        o.delivery_address,
        o.delivery_user_id,
        o.created_at,
        customer.name AS customer_name,
        customer.phone AS customer_phone,
        delivery.name AS delivery_person,
        delivery.phone AS delivery_phone,
        delivery.email AS delivery_email,
        o.total,
        o.payment_method,
        o.delivery_accepted_at,
        dl.latitude,
        dl.longitude,
        dl.recorded_at
      FROM orders o
      JOIN users customer
        ON customer.id = o.user_id
      JOIN users delivery
        ON delivery.id = o.delivery_user_id
      LEFT JOIN (
        SELECT
          order_id,
          delivery_user_id,
          MAX(id) AS latest_id
        FROM delivery_locations
        GROUP BY order_id, delivery_user_id
      ) latest
        ON latest.order_id = o.id
       AND latest.delivery_user_id = o.delivery_user_id
      LEFT JOIN delivery_locations dl
        ON dl.id = latest.latest_id
      WHERE o.status = 'OUT_FOR_DELIVERY'
        AND o.delivery_user_id IS NOT NULL
      ORDER BY o.delivery_accepted_at DESC
    `);

    return res.json(rows);

  } catch (error) {
    console.error('Active delivery tracking error:', error);

    return res.status(500).json({
      message: 'Unable to load active deliveries'
    });
  }
});

// ========================================
// CUSTOMER CANCEL ORDER
// ========================================

router.patch('/:id/cancel', auth, allow('user'), async (req, res) => {
  const conn = await db.getConnection();

  try {
    const { id } = req.params;

    await conn.beginTransaction();

    const [orders] = await conn.query(
      `SELECT * FROM orders
       WHERE id = ? AND user_id = ?
       FOR UPDATE`,
      [id, req.user.id]
    );

    if (!orders.length) {
      await conn.rollback();
      return res.status(404).json({
        message: 'Order not found'
      });
    }

    const order = orders[0];

    const cancellableStatuses = [
      'PLACED',
      'ACCEPTED',
      'PREPARING',
      'READY'
    ];

    if (!cancellableStatuses.includes(order.status)) {
      await conn.rollback();
      return res.status(400).json({
        message: `Order cannot be cancelled at ${order.status} stage`
      });
    }

    await conn.query(
      `UPDATE orders
       SET status = 'CANCELLED'
       WHERE id = ? AND user_id = ?`,
      [id, req.user.id]
    );

    await conn.commit();

    const payload = {
      orderId: Number(id),
      status: 'CANCELLED',
      cancelledBy: 'CUSTOMER',
      message: STATUS_MESSAGES.CANCELLED
    };

    emitTo(
      req,
      [
        `user:${req.user.id}`,
        'role:admin',
        'role:super_admin',
        'tracking:super-admin',
        `tracking:order:${id}`
      ],
      'order:status',
      payload
    );

    return res.json({
      message: 'Order cancelled successfully',
      orderId: Number(id),
      status: 'CANCELLED'
    });

  } catch (error) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      console.error(rollbackError);
    }

    console.error('Customer cancellation error:', error);

    return res.status(500).json({
      message: 'Unable to cancel order'
    });

  } finally {
    conn.release();
  }
});

// ========================================
// DELIVERY PERSON SAVES GPS LOCATION
// REAL GPS + DEMO GPS
// ========================================

router.post('/:id/location', auth, allow('delivery'), async (req, res) => {
  try {
    const { lat, lng, mode } = req.body;
    const { id } = req.params;

    if (
      lat === undefined ||
      lng === undefined ||
      lat === null ||
      lng === null ||
      !Number.isFinite(Number(lat)) ||
      !Number.isFinite(Number(lng)) ||
      Number(lat) < -90 ||
      Number(lat) > 90 ||
      Number(lng) < -180 ||
      Number(lng) > 180
    ) {
      return res.status(400).json({
        message: 'Valid GPS coordinates required'
      });
    }

    if (mode && mode !== 'REAL') {
      return res.status(400).json({
        message: 'Invalid GPS mode'
      });
    }

    const [orders] = await db.query(
      `SELECT id
       FROM orders
       WHERE id = ?
         AND delivery_user_id = ?
         AND status = 'OUT_FOR_DELIVERY'`,
      [id, req.user.id]
    );

    if (!orders.length) {
      return res.status(403).json({
        message: 'You cannot share GPS for this order'
      });
    }

    // Only ONE order can share GPS at a time.
    // The next order unlocks after the current one is marked delivered.
    const activeTripOrderId = await findActiveTripOrder(req.user.id);

    if (activeTripOrderId && Number(activeTripOrderId) !== Number(id)) {
      return res.status(409).json({
        message: `GPS is already active for Order #${activeTripOrderId}. Mark it as delivered before starting the next order.`,
        activeOrderId: Number(activeTripOrderId)
      });
    }

    const firstSample = !activeTripOrderId;

    await db.query(
      `INSERT INTO delivery_locations
       (order_id, delivery_user_id, latitude, longitude)
       VALUES (?, ?, ?, ?)`,
      [id, req.user.id, Number(lat), Number(lng)]
    );

    const location = {
      orderId: Number(id),
      deliveryUserId: req.user.id,
      lat: Number(lat),
      lng: Number(lng),
      mode: mode || 'REAL',
      recordedAt: new Date().toISOString()
    };

    emitTo(
      req,
      ['tracking:super-admin', `tracking:order:${id}`],
      'delivery:location',
      location
    );

    // First GPS sample: tell customer + super admin that live tracking began
    if (firstSample) {
      const [[trackedOrder]] = await db.query(
        `SELECT o.user_id, u.name AS delivery_person
         FROM orders o
         JOIN users u ON u.id = o.delivery_user_id
         WHERE o.id = ?`,
        [id]
      );

      emitTo(
        req,
        [
          `user:${trackedOrder?.user_id}`,
          'tracking:super-admin'
        ],
        'delivery:gps-started',
        {
          orderId: Number(id),
          deliveryPerson: trackedOrder?.delivery_person,
          mode: mode || 'REAL',
          message: `${trackedOrder?.delivery_person || 'Your delivery partner'} started live tracking`
        }
      );
    }

    return res.json({
      message: 'GPS location updated successfully',
      location
    });

  } catch (error) {
    console.error('Save GPS error:', error);
    return res.status(500).json({
      message: 'Unable to save GPS location'
    });
  }
});


// ========================================
// CUSTOMER + SUPER ADMIN TRACKING
// ========================================

router.get('/:id/tracking', auth, allow('user', 'super_admin'), async (req, res) => {
  try {
    const { id } = req.params;

    let sql = `
      SELECT
        o.id,
        o.user_id,
        o.status,
        o.order_type,
        o.created_at,
        o.delivered_at,
        o.delivery_user_id,
        o.delivery_accepted_at,
        o.delivery_address,
        o.total,
        o.payment_method
      FROM orders o
      WHERE o.id = ?
    `;

    const params = [id];

    if (req.user.role === 'user') {
      sql += ' AND o.user_id = ?';
      params.push(req.user.id);
    }

    if (req.user.role === 'super_admin') {
      sql += ` AND o.status = 'OUT_FOR_DELIVERY'
               AND o.delivery_user_id IS NOT NULL`;
    }

    const [orders] = await db.query(sql, params);

    if (!orders.length) {
      return res.status(404).json({
        message: 'Order not found or tracking is unavailable'
      });
    }

    const order = orders[0];

    let location = null;
    let deliveryPerson = null;

    if (
      order.status === 'OUT_FOR_DELIVERY' &&
      order.delivery_user_id
    ) {
      const [locations] = await db.query(
        `SELECT latitude, longitude, recorded_at
         FROM delivery_locations
         WHERE order_id = ?
           AND delivery_user_id = ?
         ORDER BY recorded_at DESC, id DESC
         LIMIT 1`,
        [id, order.delivery_user_id]
      );

      location = locations[0] || null;

      const [people] = await db.query(
        `SELECT id, name, phone, email
         FROM users
         WHERE id = ? AND role = 'delivery'`,
        [order.delivery_user_id]
      );

      deliveryPerson = people[0] || null;
    }

    return res.json({
      order,
      deliveryPerson,
      location
    });

  } catch (error) {
    console.error('Order tracking error:', error);
    return res.status(500).json({
      message: 'Unable to load order tracking'
    });
  }
});

// ========================================
// GPS TRAIL (route travelled so far)
// ========================================

router.get('/:id/trail', auth, allow('user', 'super_admin'), async (req, res) => {
  try {
    const { id } = req.params;

    let sql = 'SELECT id FROM orders WHERE id = ?';
    const params = [id];

    if (req.user.role === 'user') {
      sql += ' AND user_id = ?';
      params.push(req.user.id);
    }

    const [orders] = await db.query(sql, params);

    if (!orders.length) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const [rows] = await db.query(
      `SELECT latitude, longitude, recorded_at
       FROM (
         SELECT id, latitude, longitude, recorded_at
         FROM delivery_locations
         WHERE order_id = ?
         ORDER BY id DESC
         LIMIT 400
       ) recent
       ORDER BY id ASC`,
      [id]
    );

    return res.json(
      rows.map(row => ({
        lat: Number(row.latitude),
        lng: Number(row.longitude),
        recordedAt: row.recorded_at
      }))
    );

  } catch (error) {
    console.error('GPS trail error:', error);
    return res.status(500).json({ message: 'Unable to load GPS trail' });
  }
});

module.exports = router;
