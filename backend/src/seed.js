
const path = require('path');

require('dotenv').config({
  path: path.resolve(__dirname, '../.env')
});

const db = require('./config/db');
const bcrypt = require('bcryptjs');

async function seedAccounts() {
  try {
    const accounts = [
      [
        process.env.SUPER_ADMIN_NAME,
        process.env.SUPER_ADMIN_EMAIL,
        process.env.SUPER_ADMIN_PASSWORD,
        'super_admin',
        null
      ],
      [
        process.env.ADMIN_NAME,
        process.env.ADMIN_EMAIL,
        process.env.ADMIN_PASSWORD,
        'admin',
        null
      ],
      [
        process.env.DELIVERY_NAME,
        process.env.DELIVERY_EMAIL,
        process.env.DELIVERY_PASSWORD,
        'delivery',
        process.env.DELIVERY_PHONE || '9876543210'
      ]
    ];

    for (const [name, email, password, role, phone] of accounts) {
      if (!email || !password) {
        throw new Error(`${role} credentials missing in .env`);
      }

      const hash = await bcrypt.hash(password, 12);

      const [rows] = await db.query(
        'SELECT id FROM users WHERE email = ?',
        [email.toLowerCase()]
      );

      if (rows.length === 0) {
        await db.query(
          `INSERT INTO users
           (name, email, password_hash, phone, role)
           VALUES (?, ?, ?, ?, ?)`,
          [name, email.toLowerCase(), hash, phone, role]
        );

        console.log(`Created: ${role}`);
      } else {
        await db.query(
          `UPDATE users
           SET name = ?, password_hash = ?, role = ?,
               phone = COALESCE(?, phone)
           WHERE email = ?`,
          [name, hash, role, phone, email.toLowerCase()]
        );

        console.log(`Updated: ${role}`);
      }
    }

    console.log('All accounts seeded successfully!');
  } catch (error) {
    console.error('Seed failed:', error.message);
  } finally {
    await db.end();
  }
}

seedAccounts();
