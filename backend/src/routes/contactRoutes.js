
const express = require('express')
const router = express.Router()
const db = require('../config/db')

router.post('/', async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body

    if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please fill all required fields.'
      })
    }

    const sql = `
      INSERT INTO contact_messages
      (name, email, phone, subject, message)
      VALUES (?, ?, ?, ?, ?)
    `

    const values = [
      name.trim(),
      email.trim(),
      phone?.trim() || null,
      subject.trim(),
      message.trim()
    ]

    const [result] = await db.execute(sql, values)

    res.status(201).json({
      success: true,
      message: 'Message sent successfully!',
      id: result.insertId
    })

  } catch (error) {
    console.error('Contact Error:', error)

    res.status(500).json({
      success: false,
      message: 'Failed to send message.'
    })
  }
})

module.exports = router
