
const router = require('express').Router();
const db = require('../config/db');
const { auth, allow } = require('../middleware/auth');

// Public: Get active chat options
router.get('/options', async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT id, question, option_label, reply_text, display_order
       FROM chat_options
       WHERE is_active = 1
       ORDER BY display_order ASC, id ASC`
    );

    res.json({ success: true, options: rows });
  } catch (error) {
    console.error('Chat options error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to load chat options'
    });
  }
});

// Public: Save customer enquiry
router.post('/enquiries', async (req, res) => {
  try {
    const {
      customer_name,
      customer_phone,
      option_id,
      customer_message
    } = req.body;

    if (!option_id) {
      return res.status(400).json({
        success: false,
        message: 'Please select a chat option'
      });
    }

    // Get the selected option from database
    const [options] = await db.execute(
      `SELECT id, question, option_label
       FROM chat_options
       WHERE id = ? AND is_active = 1`,
      [option_id]
    );

    if (!options.length) {
      return res.status(404).json({
        success: false,
        message: 'Selected option was not found'
      });
    }

    const selected = options[0];

    const [result] = await db.execute(
      `INSERT INTO chat_enquiries
       (customer_name, customer_phone, option_id,
        selected_question, selected_option, customer_message)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        customer_name || null,
        customer_phone || null,
        selected.id,
        selected.question,
        selected.option_label,
        customer_message || null
      ]
    );

    res.status(201).json({
      success: true,
      enquiry_id: result.insertId,
      message: 'Royal Spice will contact you soon.'
    });
  } catch (error) {
    console.error('Save chat enquiry error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to save enquiry'
    });
  }
});

// Admin: Get all chat options
router.get(
  '/admin/options',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const [rows] = await db.execute(
        `SELECT * FROM chat_options
         ORDER BY display_order ASC, id ASC`
      );

      res.json({ success: true, options: rows });
    } catch (error) {
      console.error('Admin chat options error:', error);
      res.status(500).json({
        success: false,
        message: 'Unable to load chat options'
      });
    }
  }
);

// Admin: Add a chat option
router.post(
  '/admin/options',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const {
        question,
        option_label,
        reply_text,
        display_order = 0,
        is_active = 1
      } = req.body;

      if (!question || !option_label || !reply_text) {
        return res.status(400).json({
          success: false,
          message: 'Question, option and reply are required'
        });
      }

      const [result] = await db.execute(
        `INSERT INTO chat_options
         (question, option_label, reply_text, display_order, is_active)
         VALUES (?, ?, ?, ?, ?)`,
        [
          question.trim(),
          option_label.trim(),
          reply_text.trim(),
          Number(display_order) || 0,
          is_active ? 1 : 0
        ]
      );

      res.status(201).json({
        success: true,
        id: result.insertId,
        message: 'Chat option added successfully'
      });
    } catch (error) {
      console.error('Add chat option error:', error);
      res.status(500).json({
        success: false,
        message: 'Unable to add chat option'
      });
    }
  }
);

// Admin: Update a chat option
router.put(
  '/admin/options/:id',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const {
        question,
        option_label,
        reply_text,
        display_order,
        is_active
      } = req.body;

      if (!question || !option_label || !reply_text) {
        return res.status(400).json({
          success: false,
          message: 'Question, option and reply are required'
        });
      }

      const [result] = await db.execute(
        `UPDATE chat_options
         SET question = ?,
             option_label = ?,
             reply_text = ?,
             display_order = ?,
             is_active = ?
         WHERE id = ?`,
        [
          question.trim(),
          option_label.trim(),
          reply_text.trim(),
          Number(display_order) || 0,
          is_active ? 1 : 0,
          req.params.id
        ]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: 'Chat option not found'
        });
      }

      res.json({
        success: true,
        message: 'Chat option updated successfully'
      });
    } catch (error) {
      console.error('Update chat option error:', error);
      res.status(500).json({
        success: false,
        message: 'Unable to update chat option'
      });
    }
  }
);

// Admin: Delete a chat option
router.delete(
  '/admin/options/:id',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const [result] = await db.execute(
        `DELETE FROM chat_options WHERE id = ?`,
        [req.params.id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: 'Chat option not found'
        });
      }

      res.json({
        success: true,
        message: 'Chat option deleted successfully'
      });
    } catch (error) {
      console.error('Delete chat option error:', error);
      res.status(500).json({
        success: false,
        message: 'Unable to delete chat option'
      });
    }
  }
);

// Admin: View customer enquiries
router.get(
  '/admin/enquiries',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const [rows] = await db.execute(
        `SELECT *
         FROM chat_enquiries
         ORDER BY created_at DESC, id DESC`
      );

      res.json({ success: true, enquiries: rows });
    } catch (error) {
      console.error('Chat enquiries error:', error);
      res.status(500).json({
        success: false,
        message: 'Unable to load enquiries'
      });
    }
  }
);

// Admin: Update enquiry status
router.patch(
  '/admin/enquiries/:id/status',
  auth,
  allow('admin', 'super_admin'),
  async (req, res) => {
    try {
      const { status } = req.body;
      const allowedStatuses = ['NEW', 'CONTACTED', 'RESOLVED'];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid enquiry status'
        });
      }

      const [result] = await db.execute(
        `UPDATE chat_enquiries SET status = ? WHERE id = ?`,
        [status, req.params.id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: 'Enquiry not found'
        });
      }

      res.json({
        success: true,
        message: 'Enquiry status updated'
      });
    } catch (error) {
      console.error('Update enquiry status error:', error);
      res.status(500).json({
        success: false,
        message: 'Unable to update enquiry'
      });
    }
  }
);

module.exports = router;
