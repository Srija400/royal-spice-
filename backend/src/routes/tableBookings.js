
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const { auth, allow } = require('../middleware/auth');

// CUSTOMER: Submit table booking
router.post('/', async (req, res) => {
  try {
    const {
      customer_name,
      customer_phone,
      branch,
      booking_date,
      booking_time,
      guest_count,
      special_request
    } = req.body;

    if (
      !customer_name?.trim() ||
      !customer_phone?.trim() ||
      !branch?.trim() ||
      !booking_date ||
      !booking_time ||
      !Number.isInteger(Number(guest_count)) ||
      Number(guest_count) < 1
    ) {
      return res.status(400).json({
        message: 'Please fill all required booking details.'
      });
    }

    if (!/^\d{10}$/.test(customer_phone.replace(/\D/g, ''))) {
      return res.status(400).json({
        message: 'Enter a valid 10-digit mobile number.'
      });
    }

    const date = new Date(`${booking_date}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (Number.isNaN(date.getTime()) || date < today) {
      return res.status(400).json({
        message: 'Please select today or a future booking date.'
      });
    }

    const [result] = await db.execute(
      `INSERT INTO table_bookings
     (customer_name, customer_phone, branch, booking_date,
 booking_time, guest_count, special_request, status)
VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [
        customer_name.trim(),
        customer_phone.trim(),
        branch.trim(),
        booking_date,
        booking_time,
        Number(guest_count),
        special_request?.trim() || null
      ]
    );

    res.status(201).json({
      message: 'Table booking request submitted successfully.',
      bookingId: result.insertId
    });
  } catch (error) {
    console.error('Table booking submission error:', error);
    res.status(500).json({
      message: 'Unable to submit table booking.'
    });
  }
});

// ADMIN + SUPER ADMIN: View all table bookings
router.get(
  '/',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const [rows] = await db.execute(
        `SELECT id, customer_name, customer_phone, branch,
                booking_date, booking_time, guest_count,
                special_request, status, reviewed_by,
                reviewed_at, created_at
         FROM table_bookings
         ORDER BY
           CASE status
             WHEN 'PENDING' THEN 0
             ELSE 1
           END,
           created_at DESC`
      );

      res.json(rows);
    } catch (error) {
      console.error('Table booking list error:', error);
      res.status(500).json({
        message: 'Unable to load table bookings.'
      });
    }
  }
);

// ADMIN + SUPER ADMIN: Approve or reject booking
router.patch(
  '/:id/status',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      const status = String(req.body.status || '').toUpperCase();

      if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({
          message: 'Invalid booking ID.'
        });
      }

      if (!['APPROVED', 'REJECTED'].includes(status)) {
        return res.status(400).json({
          message: 'Status must be APPROVED or REJECTED.'
        });
      }

      const reviewerId = req.user?.id || null;

      const [result] = await db.execute(
        `UPDATE table_bookings
         SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
         WHERE id = ? AND status = 'PENDING'`,
        [status, reviewerId, id]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({
          message: 'Booking not found or already reviewed.'
        });
      }

      res.json({
        message: `Table booking ${status.toLowerCase()} successfully.`,
        id,
        status
      });
    } catch (error) {
      console.error('Table booking status error:', error);
      res.status(500).json({
        message: 'Unable to update table booking status.'
      });
    }
  }
);

module.exports = router;
