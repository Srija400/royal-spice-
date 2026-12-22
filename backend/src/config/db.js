
const mysql = require('mysql2/promise');
const path = require('path');

require('dotenv').config({
  path: path.resolve(__dirname, '../../.env')
});

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 4000),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
ssl: {
  minVersion: 'TLSv1.2',
  rejectUnauthorized: true
}
});

async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ TiDB Cloud Connected Successfully!');
    console.log('Database:', process.env.DB_NAME);
    connection.release();
  } catch (error) {
    console.error('❌ Database Connection Failed:', error.message);
  }
}

testConnection();

module.exports = pool;
