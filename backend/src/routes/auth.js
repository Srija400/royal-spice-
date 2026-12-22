
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const safe = u => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role
});

// Helpers
const digits = v => String(v || '').replace(/\D/g, '').slice(-10);
const norm = v => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();

const signToken = user =>
  jwt.sign(user, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });

// ========================================
// CUSTOMER REGISTER
// ========================================

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({
        message: 'Name, valid email and password (6+ characters) required'
      });
    }

    const [old] = await db.query(
      'SELECT id FROM users WHERE email=?',
      [email.toLowerCase()]
    );

    if (old.length) {
      return res.status(409).json({
        message: 'Email already registered. Please login.'
      });
    }

    const hash = await bcrypt.hash(password, 12);

    const [r] = await db.query(
      "INSERT INTO users(name,email,password_hash,phone,role) VALUES(?,?,?,?,'user')",
      [name, email.toLowerCase(), hash, phone || null]
    );

    const user = {
      id: r.insertId,
      name,
      email: email.toLowerCase(),
      phone: phone || null,
      role: 'user'
    };

    res.status(201).json({ token: signToken(user), user });
  } catch (e) {
    res.status(500).json({ message: 'Registration failed', error: e.message });
  }
});

// ========================================
// LOGIN (ALL ROLES)
// ========================================

router.post('/login', async (req, res) => {
  try {
    const { email, password, role, name, phone } = req.body;

    const [rows] = await db.query(
      'SELECT * FROM users WHERE email=?',
      [String(email || '').toLowerCase()]
    );

    const u = rows[0];

    if (!u || !(await bcrypt.compare(password || '', u.password_hash))) {
      return res.status(401).json({
        message: 'Invalid email or password'
      });
    }

    if (role && u.role !== role) {
      return res.status(403).json({
        message: `This login is for ${role.replace('_', ' ')} accounts only`
      });
    }

    if (role === 'delivery') {
      if (!norm(name) || digits(phone).length !== 10) {
        return res.status(400).json({
          message: 'Name and 10-digit mobile number are required'
        });
      }

      if (!digits(u.phone)) {
        return res.status(403).json({
          message: 'No mobile number is registered for this delivery account.'
        });
      }

      if (
        norm(u.name) !== norm(name) ||
        digits(u.phone) !== digits(phone)
      ) {
        return res.status(401).json({
          message: 'Name or mobile number does not match this delivery account'
        });
      }
    }

    // No delivery approval check.
    // Registered delivery partners can login directly.

    const user = safe(u);

    res.json({
      token: signToken(user),
      user
    });
  } catch (e) {
    res.status(500).json({
      message: 'Login failed',
      error: e.message
    });
  }
});

// ========================================
// DELIVERY PARTNER SELF REGISTER
// ACCOUNT ACTIVE IMMEDIATELY
// ========================================

router.post('/register-delivery', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    const ph = digits(phone);

    if (
      !norm(name) ||
      !email ||
      !password ||
      password.length < 6 ||
      ph.length !== 10
    ) {
      return res.status(400).json({
        message: 'Name, email, 10-digit mobile number and password (6+ characters) are required'
      });
    }

    const mail = String(email).toLowerCase().trim();

    const [old] = await db.query(
      'SELECT id FROM users WHERE email=? OR phone=?',
      [mail, ph]
    );

    if (old.length) {
      return res.status(409).json({
        message: 'This email or mobile number is already registered'
      });
    }

    const hash = await bcrypt.hash(password, 12);
    const cleanName = String(name).trim();

    const [r] = await db.query(
      "INSERT INTO users(name,email,password_hash,phone,role,is_active) VALUES(?,?,?,?,'delivery',1)",
      [cleanName, mail, hash, ph]
    );

    res.status(201).json({
      message: 'Registration successful! You can login now.',
      user: {
        id: r.insertId,
        name: cleanName,
        email: mail,
        phone: ph,
        role: 'delivery'
      }
    });
  } catch (e) {
    res.status(500).json({
      message: 'Registration failed',
      error: e.message
    });
  }
});

module.exports = router;
