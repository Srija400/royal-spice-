
const router = require('express').Router();
const db = require('../config/db');
const bcrypt = require('bcryptjs');
const { auth, allow } = require('../middleware/auth');

const multer = require('multer');
const fs = require('fs');

router.post('/feedback', async (req, res) => {
  const rating = Number(req.body.rating);
  if (![1, 2, 3, 4, 5].includes(rating)) return res.status(400).json({ message: 'Select a star rating' });
  try {
    await db.query('CREATE TABLE IF NOT EXISTS feedback (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100), rating TINYINT NOT NULL, message TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
    await db.query('INSERT INTO feedback (name, rating, message) VALUES (?, ?, ?)', [String(req.body.name || '').slice(0, 100), rating, String(req.body.message || '').slice(0, 1000)]);
    res.status(201).json({ message: 'Thank you' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Unable to save feedback' });
  }
});
const path = require('path');

// ========================================
// FOOD IMAGE UPLOAD CONFIGURATION
// ========================================

const foodUploadDir = path.join(__dirname, '../uploads/food');

fs.mkdirSync(foodUploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, foodUploadDir);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const filename =
      `food-${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`;

    cb(null, filename);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(
        new Error('Only JPG, PNG and WEBP images are allowed')
      );
    }

    cb(null, true);
  }
});

// Handle image upload errors
const uploadFoodImage = (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        message: err.message || 'Image upload failed'
      });
    }

    next();
  });
};

// Delete temporary uploaded image
const deleteTempFoodImage = (file) => {
  if (file && file.path && fs.existsSync(file.path)) {
    try {
      fs.unlinkSync(file.path);
    } catch (error) {
      console.error(
        'Temporary image delete error:',
        error.message
      );
    }
  }
};

// Delete only images uploaded by this backend
const deleteUploadedFoodImage = (imagePath) => {
  if (
    !imagePath ||
    typeof imagePath !== 'string' ||
    !imagePath.startsWith('/uploads/food/')
  ) {
    return;
  }

  const filename = path.basename(imagePath);
  const filePath = path.join(foodUploadDir, filename);

  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (error) {
      console.error(
        'Food image delete error:',
        error.message
      );
    }
  }
};

// Validate positive numeric IDs
const isValidId = (id) => {
  return /^\d+$/.test(String(id)) && Number(id) > 0;
};

// ========================================
// DASHBOARD STATISTICS
// ========================================

router.get(
  '/stats',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const [[allTime]] = await db.query(`
        SELECT
          COALESCE(SUM(total), 0) AS totalSales,
          COUNT(*) AS totalOrders
        FROM orders
        WHERE status <> 'CANCELLED'
      `);

      const [[today]] = await db.query(`
        SELECT
          COALESCE(
            SUM(
              CASE
                WHEN status <> 'CANCELLED' THEN total
                ELSE 0
              END
            ),
            0
          ) AS todaySales,

          COUNT(*) AS todayOrders,

          COALESCE(
            SUM(
              status IN (
                'PLACED',
                'ACCEPTED',
                'PREPARING',
                'READY'
              )
            ),
            0
          ) AS todayPending,

          COALESCE(
            SUM(status = 'DELIVERED'),
            0
          ) AS todayDelivered,

          COALESCE(
            SUM(status = 'CANCELLED'),
            0
          ) AS todayCancelled

        FROM orders
        WHERE DATE(created_at) = CURDATE()
      `);

      const [[delivery]] = await db.query(`
        SELECT COUNT(*) AS deliveredToday
        FROM orders
        WHERE delivered_at >= CURDATE()
          AND delivered_at < CURDATE() + INTERVAL 1 DAY
      `);

      res.json({
        totalSales: Number(allTime.totalSales || 0),
        totalOrders: Number(allTime.totalOrders || 0),
        todaySales: Number(today.todaySales || 0),
        todayOrders: Number(today.todayOrders || 0),
        todayPending: Number(today.todayPending || 0),
        todayDelivered: Number(today.todayDelivered || 0),
        todayCancelled: Number(today.todayCancelled || 0),
        deliveredToday: Number(delivery.deliveredToday || 0)
      });

    } catch (e) {
      console.error('Dashboard stats error:', e);

      res.status(500).json({
        message: 'Unable to load dashboard statistics'
      });
    }
  }
);

// ========================================
// ATTENDANCE - MARK ATTENDANCE
// ========================================

router.post(
  '/attendance',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const { faceImage } = req.body;

      await db.query(
        `INSERT INTO attendance
          (user_id, attendance_date, marked_at, face_image_ref)
         VALUES (?, CURDATE(), NOW(), ?)
         ON DUPLICATE KEY UPDATE
          marked_at = NOW(),
          face_image_ref = VALUES(face_image_ref)`,
        [
          req.user.id,
          faceImage || null
        ]
      );

      res.json({
        message: 'Attendance marked successfully'
      });

    } catch (e) {
      console.error('Attendance error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// ATTENDANCE - SUPER ADMIN VIEW
// ========================================

router.get(
  '/attendance',
  auth,
  allow('super_admin'),
  async (req, res) => {
    try {
            const [rows] = await db.query(
        `SELECT
           o.id AS order_id,
           o.status AS order_status,
           o.order_type,
           o.delivery_address,
           o.created_at AS order_created_at,
           o.delivery_accepted_at,

           customer.id AS customer_id,
           customer.name AS customer_name,
           customer.phone AS customer_phone,

           delivery.id AS delivery_user_id,
           delivery.name AS delivery_person,
           delivery.phone AS delivery_phone,

           latest.latitude,
           latest.longitude,
           latest.recorded_at,

           COALESCE(history.samples, 0) AS samples,
           0 AS distance_km

         FROM orders o

         JOIN users customer
           ON customer.id = o.user_id

         JOIN users delivery
           ON delivery.id = o.delivery_user_id
          AND delivery.role = 'delivery'

         LEFT JOIN (
           SELECT
             order_id,
             delivery_user_id,
             MAX(id) AS latest_id,
             COUNT(*) AS samples
           FROM delivery_locations
           GROUP BY order_id, delivery_user_id
         ) history
           ON history.order_id = o.id
          AND history.delivery_user_id = o.delivery_user_id

         LEFT JOIN delivery_locations latest
           ON latest.id = history.latest_id

         WHERE o.order_type = 'Delivery'
           AND o.status = 'OUT_FOR_DELIVERY'
           AND o.delivery_user_id IS NOT NULL

         ORDER BY o.delivery_accepted_at DESC`
      );

      res.json(rows);

    } catch (e) {
      console.error('Get attendance error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// CUSTOMERS & STAFF - SUPER ADMIN
// ========================================

router.get(
  '/users',
  auth,
  allow('super_admin'),
  async (req, res) => {
    try {
      const [rows] = await db.query(
        `SELECT
           id,
           name,
           email,
           phone,
           role,
           created_at
         FROM users
         ORDER BY created_at DESC`
      );

      const customers = rows.filter(
        user => user.role === 'user'
      );

      const staff = rows.filter(
        user => ['admin', 'delivery'].includes(user.role)
      );

      res.json({
        customers,
        staff
      });

    } catch (e) {
      console.error('Get users error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// CREATE STAFF - SUPER ADMIN
// ========================================

router.post(
  '/users',
  auth,
  allow('super_admin'),
  async (req, res) => {
    try {
      const { name, email, password, role, phone } = req.body;

      if (
        !name?.trim() ||
        !email?.trim() ||
        !password ||
        password.length < 6
      ) {
        return res.status(400).json({
          message: 'Valid name, email and password are required'
        });
      }

      if (!['admin', 'delivery'].includes(role)) {
        return res.status(400).json({
          message: 'Role must be admin or delivery'
        });
      }

      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);

      // Delivery staff log in with name + mobile number + email + password
      if (role === 'delivery' && cleanPhone.length !== 10) {
        return res.status(400).json({
          message: 'A valid 10-digit mobile number is required for delivery staff'
        });
      }

      const hash = await bcrypt.hash(password, 12);

      const [result] = await db.query(
        `INSERT INTO users
          (name, email, password_hash, phone, role)
         VALUES (?, ?, ?, ?, ?)`,
        [
          cleanName,
          cleanEmail,
          hash,
          cleanPhone || null,
          role
        ]
      );

      res.status(201).json({
        id: result.insertId,
        message: 'Staff account created successfully'
      });

    } catch (e) {
      console.error('Create staff error:', e);

      if (e.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
          message: 'This email address is already registered'
        });
      }

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// BULK ORDER - CUSTOMER BOOKING
// ========================================

router.post(
  '/bulk-orders',
  auth,
  allow('user'),
  async (req, res) => {
    try {
      const {
        name,
        phone,
        event,
        guests,
        date,
        venue,
        event_details,
        notes
      } = req.body;

      if (
        !name ||
        !phone ||
        !event ||
        !guests ||
        !date
      ) {
        return res.status(400).json({
          message: 'Please provide all required booking details'
        });
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({
          message: 'Invalid event date'
        });
      }

      const guestCount = Number(guests);

      if (
        !Number.isInteger(guestCount) ||
        guestCount < 25
      ) {
        return res.status(400).json({
          message: 'Minimum 25 guests required'
        });
      }

      const [result] = await db.query(
        `INSERT INTO bulk_orders
          (
            user_id,
            customer_name,
            phone,
            event_type,
            guests,
            event_date,
            venue,
            event_details,
            notes,
            status
          )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
        [
          req.user.id,
          name.trim(),
          phone.trim(),
          event,
          guestCount,
          date,
          venue || null,
          event_details || null,
          notes || null
        ]
      );

      req.app.get('io')?.to('role:admin').to('role:super_admin').to('role:delivery')
        .emit('bulk:new', { id: result.insertId, guests: guestCount });

      res.status(201).json({
        message: 'Bulk order request submitted successfully',
        id: result.insertId,
        status: 'PENDING'
      });

    } catch (e) {
      console.error('Bulk order booking error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// BULK ORDER - SUPER ADMIN VIEW
// ========================================

router.get(
  '/bulk-orders',
  auth,
  allow('super_admin'),
  async (req, res) => {
    try {
      const [rows] = await db.query(
        `SELECT
           b.*,
           u.email AS customer_email
         FROM bulk_orders b
         LEFT JOIN users u ON u.id = b.user_id
         ORDER BY b.created_at DESC`
      );

      res.json(rows);

    } catch (e) {
      console.error('Get bulk orders error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// BULK ORDER - APPROVE / REJECT
// ========================================

router.patch(
  '/bulk-orders/:id/status',
  auth,
  allow('super_admin'),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status, admin_note } = req.body;

      if (!isValidId(id)) {
        return res.status(400).json({
          message: 'Invalid bulk order ID'
        });
      }

      if (!['APPROVED', 'REJECTED'].includes(status)) {
        return res.status(400).json({
          message: 'Status must be APPROVED or REJECTED'
        });
      }

      const [result] = await db.query(
        `UPDATE bulk_orders
         SET status = ?, admin_note = ?
         WHERE id = ? AND status = 'PENDING'`,
        [
          status,
          admin_note || null,
          id
        ]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({
          message: 'Booking not found or already processed'
        });
      }

      if (status === 'APPROVED') {
        const [[row]] = await db.query('SELECT user_id FROM bulk_orders WHERE id = ?', [id]);
        req.app.get('io')?.to(`user:${row.user_id}`).emit('bulk:approved', { id });
      }

      res.json({
        message: `Bulk order ${status.toLowerCase()} successfully`,
        id,
        status
      });

    } catch (e) {
      console.error('Bulk order status error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// BULK ORDER - CUSTOMER OWN BOOKINGS
// ========================================

router.get(
  '/my-bulk-orders',
  auth,
  allow('user'),
  async (req, res) => {
    try {
      const [rows] = await db.query(
        `SELECT
           id,
           customer_name,
           phone,
           event_type,
           guests,
           event_date,
           venue,
           event_details,
           notes,
           status,
           admin_note,
           created_at
         FROM bulk_orders
         WHERE user_id = ?
         ORDER BY created_at DESC`,
        [req.user.id]
      );

      res.json(rows);

    } catch (e) {
      console.error('My bulk orders error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// FOOD MANAGEMENT - VIEW ALL ITEMS
// ========================================

router.get(
  '/menu-items',
  auth,
  allow('super_admin'),
  async (req, res) => {
    try {
      const [rows] = await db.query(
        `SELECT *
         FROM menu_items
         ORDER BY created_at DESC`
      );

      res.json(rows);

    } catch (e) {
      console.error('Get menu items error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// FOOD MANAGEMENT - ADD ITEM
// ========================================

router.post(
  '/menu-items',
  auth,
  allow('super_admin'),
  uploadFoodImage,
  async (req, res) => {
    try {
      const {
        name,
        description,
        price,
        category
      } = req.body;

      if (
        !name?.trim() ||
        !category?.trim() ||
        price === undefined ||
        price === null ||
        price === '' ||
        !Number.isFinite(Number(price)) ||
        Number(price) < 0
      ) {
        deleteTempFoodImage(req.file);

        return res.status(400).json({
          message: 'Valid food name, category and price are required'
        });
      }

      const uploadedImage = req.file
        ? `/uploads/food/${req.file.filename}`
        : (req.body.image?.trim() || null);

      const [result] = await db.query(
        `INSERT INTO menu_items
          (
            name,
            description,
            price,
            category,
            image,
            is_available
          )
         VALUES (?, ?, ?, ?, ?, 1)`,
        [
          name.trim(),
          description?.trim() || null,
          Number(price),
          category.trim(),
          uploadedImage
        ]
      );

      res.status(201).json({
        message: 'Food item added successfully',
        id: result.insertId,
        image: uploadedImage
      });

    } catch (e) {
      deleteTempFoodImage(req.file);

      console.error('Add menu item error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// FOOD MANAGEMENT - EDIT ITEM
// ========================================

router.put(
  '/menu-items/:id',
  auth,
  allow('super_admin'),
  uploadFoodImage,
  async (req, res) => {
    try {
      const { id } = req.params;

      const {
        name,
        description,
        price,
        category
      } = req.body;

      if (!isValidId(id)) {
        deleteTempFoodImage(req.file);

        return res.status(400).json({
          message: 'Invalid food item ID'
        });
      }

      if (
        !name?.trim() ||
        !category?.trim() ||
        price === undefined ||
        price === null ||
        price === '' ||
        !Number.isFinite(Number(price)) ||
        Number(price) < 0
      ) {
        deleteTempFoodImage(req.file);

        return res.status(400).json({
          message: 'Valid food name, category and price are required'
        });
      }

      const [existingRows] = await db.query(
        'SELECT image FROM menu_items WHERE id = ?',
        [id]
      );

      if (!existingRows.length) {
        deleteTempFoodImage(req.file);

        return res.status(404).json({
          message: 'Food item not found'
        });
      }

      const oldImage = existingRows[0].image;

      const newImage = req.file
        ? `/uploads/food/${req.file.filename}`
        : (
            req.body.image !== undefined
              ? (req.body.image?.trim() || null)
              : oldImage
          );

      await db.query(
        `UPDATE menu_items
         SET
           name = ?,
           description = ?,
           price = ?,
           category = ?,
           image = ?
         WHERE id = ?`,
        [
          name.trim(),
          description?.trim() || null,
          Number(price),
          category.trim(),
          newImage,
          id
        ]
      );

      if (req.file && oldImage !== newImage) {
        deleteUploadedFoodImage(oldImage);
      }

      res.json({
        message: 'Food item updated successfully',
        image: newImage
      });

    } catch (e) {
      deleteTempFoodImage(req.file);

      console.error('Update menu item error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// FOOD MANAGEMENT - DELETE ITEM
// ========================================

router.delete(
  '/menu-items/:id',
  auth,
  allow('super_admin'),
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!isValidId(id)) {
        return res.status(400).json({
          message: 'Invalid food item ID'
        });
      }

      const [rows] = await db.query(
        'SELECT image FROM menu_items WHERE id = ?',
        [id]
      );

      if (!rows.length) {
        return res.status(404).json({
          message: 'Food item not found'
        });
      }

      await db.query(
        'DELETE FROM menu_items WHERE id = ?',
        [id]
      );

      deleteUploadedFoodImage(rows[0].image);

      res.json({
        message: 'Food item deleted successfully'
      });

    } catch (e) {
      console.error('Delete menu item error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// FOOD MANAGEMENT - AVAILABILITY
// ========================================

router.patch(
  '/menu-items/:id/availability',
  auth,
  allow('super_admin'),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { is_available } = req.body;

      if (!isValidId(id)) {
        return res.status(400).json({
          message: 'Invalid food item ID'
        });
      }

      if (![true, false, 1, 0].includes(is_available)) {
        return res.status(400).json({
          message: 'is_available must be true or false'
        });
      }

      const [result] = await db.query(
        `UPDATE menu_items
         SET is_available = ?
         WHERE id = ?`,
        [
          is_available ? 1 : 0,
          id
        ]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          message: 'Food item not found'
        });
      }

      res.json({
        message: 'Food availability updated successfully',
        is_available: Boolean(is_available)
      });

    } catch (e) {
      console.error('Food availability error:', e);

      res.status(500).json({
        message: e.message
      });
    }
  }
);

// ========================================
// PUBLIC MENU - CUSTOMER WEBSITE
// ========================================

router.get(
  '/public-menu-items',
  async (req, res) => {
    try {
      const [rows] = await db.query(
        `SELECT
           id,
           name,
           description,
           price,
           category,
           image,
           is_available
         FROM menu_items
         WHERE is_available = 1
         ORDER BY created_at DESC`
      );

      res.json(rows);

    } catch (e) {
      console.error('Public menu error:', e);

      res.status(500).json({
        message: 'Unable to load food menu'
      });
    }
  }
);

// ========================================
// SUPER ADMIN - LIVE DELIVERY TRACKING
// ========================================

router.get(
  '/delivery-locations',
  auth,
  allow('super_admin'),
  async (req, res) => {
    try {
      const [rows] = await db.query(
        `SELECT
           o.id AS order_id,
           o.status AS order_status,
           o.order_type,
           o.delivery_address,
           o.created_at AS order_created_at,
           o.delivery_accepted_at,

           customer.id AS customer_id,
           customer.name AS customer_name,
           customer.phone AS customer_phone,

           delivery.id AS delivery_user_id,
           delivery.name AS delivery_person,
           delivery.phone AS delivery_phone,

           latest.latitude,
           latest.longitude,
           latest.recorded_at,

           COALESCE(history.samples, 0) AS samples,
           0 AS distance_km

         FROM orders o

         JOIN users customer
           ON customer.id = o.user_id

         JOIN users delivery
           ON delivery.id = o.delivery_user_id
          AND delivery.role = 'delivery'

         LEFT JOIN delivery_locations latest
           ON latest.id = (
             SELECT dl.id
             FROM delivery_locations dl
             WHERE dl.order_id = o.id
               AND dl.delivery_user_id = o.delivery_user_id
             ORDER BY dl.recorded_at DESC, dl.id DESC
             LIMIT 1
           )

         LEFT JOIN (
           SELECT
             order_id,
             delivery_user_id,
             COUNT(*) AS samples
           FROM delivery_locations
           GROUP BY order_id, delivery_user_id
         ) history
           ON history.order_id = o.id
          AND history.delivery_user_id = o.delivery_user_id

         WHERE o.order_type = 'Delivery'
           AND o.status = 'OUT_FOR_DELIVERY'
           AND o.delivery_user_id IS NOT NULL

         ORDER BY o.delivery_accepted_at DESC`
      );

      res.json(
        rows.map(row => ({
          ...row,

          latitude:
            row.latitude === null
              ? null
              : Number(row.latitude),

          longitude:
            row.longitude === null
              ? null
              : Number(row.longitude),

          samples: Number(row.samples || 0),
          distance_km: Number(row.distance_km || 0)
        }))
      );

    } catch (e) {
      console.error('Delivery tracking error:', e);

      res.status(500).json({
        message: 'Unable to load delivery tracking',
        error: e.message
      });
    }
  }
);

module.exports = router;
