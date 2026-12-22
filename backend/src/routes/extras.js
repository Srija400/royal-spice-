
const router = require('express').Router();
const db = require('../config/db');
const { auth, allow } = require('../middleware/auth');

const ready = (async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS face_staff (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      phone VARCHAR(15) NOT NULL UNIQUE,
      job VARCHAR(60),
      descriptor TEXT NOT NULL,
      photo MEDIUMTEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS face_attendance (
      id INT AUTO_INCREMENT PRIMARY KEY,
      staff_id INT NOT NULL,
      att_date DATE NOT NULL,
      marked_at DATETIME NOT NULL,
      photo MEDIUMTEXT,
      UNIQUE KEY one_per_day(staff_id, att_date)
    )
  `);
})();

ready.catch(e => console.error('Face tables:', e.message));

const run = fn => async (req, res) => {
  try {
    await ready;
    await fn(req, res);
  } catch (e) {
    console.error(e);

    res.status(e.code === 'ER_DUP_ENTRY' ? 409 : 500).json({
      message:
        e.code === 'ER_DUP_ENTRY'
          ? 'This mobile number is already registered'
          : 'Server error'
    });
  }
};

const admins = [auth, allow('admin', 'super_admin')];

const validFace = d =>
  Array.isArray(d) &&
  d.length === 128 &&
  d.every(Number.isFinite);

const distance = (a, b) =>
  Math.sqrt(
    a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0)
  );

async function match(descriptor) {
  const [rows] = await db.query(
    'SELECT id, name, descriptor FROM face_staff'
  );

  return rows
    .map(r => ({
      ...r,
      d: distance(descriptor, JSON.parse(r.descriptor))
    }))
    .sort((a, b) => a.d - b.d)
    .find(r => r.d < 0.5);
}

const mark = (id, photo) =>
  db.query(
    `INSERT IGNORE INTO face_attendance
     (staff_id, att_date, marked_at, photo)
     VALUES (?, CURDATE(), NOW(), ?)`,
    [id, photo || null]
  );

// ========================================
// FACE REGISTRATION
// ========================================

router.post('/face/register', admins, run(async (req, res) => {
  const { name, phone, job, descriptor, photo } = req.body;

  if (
    !name?.trim() ||
    !/^\d{10}$/.test(phone || '') ||
    !validFace(descriptor)
  ) {
    return res.status(400).json({
      message: 'Name, 10-digit mobile and face are required'
    });
  }

  if (await match(descriptor)) {
    return res.status(409).json({
      message: 'This face is already registered'
    });
  }

  const [r] = await db.query(
    `INSERT INTO face_staff
     (name, phone, job, descriptor, photo)
     VALUES (?, ?, ?, ?, ?)`,
    [
      name.trim(),
      phone,
      job || null,
      JSON.stringify(descriptor),
      photo || null
    ]
  );

  await mark(r.insertId, photo);

  res.json({
    message: `${name.trim()} registered and marked present`
  });
}));

// ========================================
// FACE ATTENDANCE
// ========================================

router.post('/face/mark', admins, run(async (req, res) => {
  if (!validFace(req.body.descriptor)) {
    return res.status(400).json({
      message: 'Face not captured'
    });
  }

  const person = await match(req.body.descriptor);

  if (!person) {
    return res.status(404).json({
      message: 'Face not recognised. Register as new staff first.'
    });
  }

  const [r] = await mark(person.id, req.body.photo);

  res.json({
    message: r.affectedRows
      ? `${person.name} marked present`
      : `${person.name} already marked today`
  });
}));

// ========================================
// DAILY FACE ATTENDANCE
// ========================================

router.get('/face/daily', auth, allow('super_admin'), run(async (req, res) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '')
    ? req.query.date
    : null;

  const [rows] = await db.query(
    `SELECT
       s.id,
       s.name,
       s.phone,
       s.job,
       DATE_FORMAT(a.marked_at, '%h:%i %p') AS time,
       COALESCE(a.photo, s.photo) AS photo
     FROM face_staff s
     LEFT JOIN face_attendance a
       ON a.staff_id = s.id
       AND a.att_date = COALESCE(?, CURDATE())
     ORDER BY a.marked_at IS NULL, a.marked_at`,
    [date]
  );

  res.json(rows);
}));

// ========================================
// BULK ORDER COUNT
// ========================================

router.get('/bulk-count', auth, allow('admin', 'super_admin', 'delivery'), run(async (req, res) => {
  const [[r]] = await db.query(
    "SELECT COUNT(*) AS n FROM bulk_orders WHERE status = 'PENDING'"
  );

  res.json({
    pending: Number(r.n)
  });
}));

// ========================================
// DELIVERY PARTNERS
// TiDB-compatible query
// ========================================

router.get('/partners', auth, allow('super_admin'), run(async (req, res) => {

  const [rows] = await db.query(`
    SELECT
      u.id,
      u.name,
      u.phone,
      l.order_id,
      l.latitude,
      l.longitude,
      TIMESTAMPDIFF(
        SECOND,
        l.recorded_at,
        NOW()
      ) AS age

    FROM users u

    LEFT JOIN (
      SELECT
        d.delivery_user_id,
        MAX(d.id) AS latest_id

      FROM delivery_locations d

      INNER JOIN orders o
        ON o.id = d.order_id

      WHERE o.status = 'OUT_FOR_DELIVERY'

      GROUP BY d.delivery_user_id
    ) latest
      ON latest.delivery_user_id = u.id

    LEFT JOIN delivery_locations l
      ON l.id = latest.latest_id

    WHERE u.role = 'delivery'

    ORDER BY u.name
  `);

  const io = req.app.get('io');

  const rooms = io
    ? io.sockets.adapter.rooms
    : new Map();

  res.json(
    rows.map(r => ({
      ...r,
      online: rooms.has(`user:${r.id}`),
      live: r.age !== null && Number(r.age) >= 0 && Number(r.age) < 90
    }))
  );
}));

module.exports = router;
