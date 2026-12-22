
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
  maxIdle: 5,
  idleTimeout: 60000,
  queueLimit: 0,

  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,

  connectTimeout: 20000,
  dateStrings: true,

  ssl: {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true
  }
});

pool.on('connection', () => {
  console.log('TiDB pool: New connection established');
});

pool.on('error', error => {
  console.error('TiDB pool error:', error.code, error.message);
});

async function testConnection() {
  try {
    const connection = await pool.getConnection();

    await connection.ping();

    console.log('TiDB Cloud Connected Successfully!');
    console.log('Database:', process.env.DB_NAME);

    connection.release();
  } catch (error) {
    console.error(
      'Database Connection Failed:',
      error.code,
      error.message
    );
  }
}

testConnection();

module.exports = pool;
