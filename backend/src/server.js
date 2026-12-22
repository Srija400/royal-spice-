const path = require('path');

require('dotenv').config({
  path: path.resolve(__dirname, '../.env')
});

const express = require('express');
const cors = require('cors');
const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const db = require('./config/db');

const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');
const management = require('./routes/management');
const chatRoutes = require('./routes/chat');
const tableBookingRoutes = require('./routes/tableBookings');

const app = express();
const httpServer = http.createServer(app);

// ========================================
// CORS CONFIGURATION
// ========================================

const corsOptions = {
  origin: true,
  credentials: true
};

app.use(cors(corsOptions));

// ========================================
// SOCKET.IO CONFIGURATION
// ========================================

const io = new Server(httpServer, {
  cors: corsOptions
});

// Make Socket.IO available inside Express routes
app.set('io', io);

// Verify JWT for every socket connection
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error('Authentication required'));
    }

    const user = jwt.verify(token, process.env.JWT_SECRET);

    socket.user = user;
    next();

  } catch (error) {
    next(new Error('Invalid or expired session'));
  }
});

// ========================================
// SOCKET CONNECTION
// ========================================

io.on('connection', (socket) => {
  const user = socket.user;

  console.log(
    `Socket connected: User ${user.id} (${user.role})`
  );

  // Personal + role rooms (used for live notifications / toaster alerts)
  socket.join(`user:${user.id}`);
  socket.join(`role:${user.role}`);

  // Super Admin receives all active delivery updates
  if (user.role === 'super_admin') {
    socket.join('tracking:super-admin');
  }

  // Customer or Super Admin requests access to one order
  socket.on('tracking:join-order', async (orderId) => {
    try {
      const id = Number(orderId);

      if (!Number.isInteger(id) || id <= 0) {
        socket.emit('tracking:error', {
          message: 'Invalid order ID'
        });
        return;
      }

      let sql = `
        SELECT id
        FROM orders
        WHERE id = ?
      `;

      const params = [id];

      if (user.role === 'user') {
        sql += ' AND user_id = ?';
        params.push(user.id);
      } else if (user.role === 'super_admin') {
        sql += `
          AND status = 'OUT_FOR_DELIVERY'
          AND delivery_user_id IS NOT NULL
        `;
      } else {
        socket.emit('tracking:error', {
          message: 'Permission denied'
        });
        return;
      }

      const [orders] = await db.query(sql, params);

      if (!orders.length) {
        socket.emit('tracking:error', {
          message: 'Order not found or tracking unavailable'
        });
        return;
      }

      socket.join(`tracking:order:${id}`);

      socket.emit('tracking:joined', {
        orderId: id,
        message: 'Tracking connected successfully'
      });

    } catch (error) {
      console.error('Socket tracking join error:', error);

      socket.emit('tracking:error', {
        message: 'Unable to connect to order tracking'
      });
    }
  });

  socket.on('tracking:leave-order', (orderId) => {
    const id = Number(orderId);

    if (Number.isInteger(id) && id > 0) {
      socket.leave(`tracking:order:${id}`);
    }
  });

  socket.on('disconnect', () => {
    console.log(
      `Socket disconnected: User ${user.id}`
    );
  });
});

// ========================================
// BODY PARSER
// ========================================

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/api/contact', require('./routes/contactRoutes'))
// ========================================
// SERVE UPLOADED FOOD IMAGES
// ========================================

app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'))
);

// ========================================
// HEALTH CHECK
// ========================================

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');

    res.json({
      ok: true,
      service: 'Royal Spice API',
      database: 'connected',
      socket: 'enabled'
    });

  } catch (error) {
    console.error('Database health error:', error.message);

    res.status(503).json({
      ok: false,
      service: 'Royal Spice API',
      database: 'disconnected'
    });
  }
});

// ========================================
// API ROUTES
// ========================================

app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/management', management);
app.use('/api/chat', chatRoutes);
app.use('/api/extras', require('./routes/extras'));
app.use('/api/table-bookings', tableBookingRoutes);

// ========================================
// 404 HANDLER
// ========================================

app.use((req, res) => {
  res.status(404).json({
    message: 'API route not found'
  });
});

// ========================================
// GLOBAL ERROR HANDLER
// ========================================

app.use((err, req, res, next) => {
  console.error('Server error:', err);

  res.status(500).json({
    message: 'Internal server error'
  });
});


// Auto-add users.is_active (existing users stay active)
(async () => {
  try {
    const [cols] = await db.query(
      `SELECT COUNT(*) AS n FROM information_schema.columns
       WHERE table_schema = DATABASE()
         AND table_name = 'users' AND column_name = 'is_active'`
    );

    if (!cols[0].n) {
      await db.query(
        'ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1'
      );
      console.log('Added users.is_active column');
    }
  } catch (error) {
    console.error('is_active migration failed:', error.message);
  }
})();

// ========================================
// START SERVER
// ========================================

const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
  console.log('================================');
  console.log('ROYAL SPICE BACKEND STARTED');
  console.log(`Server running on port ${PORT}`);
  console.log(`API: http://localhost:${PORT}/api`);
  console.log(`Health: http://localhost:${PORT}/api/health`);
  console.log('Socket.IO: enabled');
  console.log('Food uploads: /uploads/food');
  console.log('================================');
});
