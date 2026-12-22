const mysql = require('mysql2/promise');
const path = require('path');

require('dotenv').config({
  path: path.resolve(__dirname, '../../.env')
});

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  ssl: false,
  allowPublicKeyRetrieval: true
});

async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ MySQL Database Connected Successfully!');
    console.log('Database:', process.env.DB_NAME);
    connection.release();
  } catch (error) {
    console.error('❌ MySQL Connection Failed:', error.message);
  }
}

testConnection();

module.exports = pool;