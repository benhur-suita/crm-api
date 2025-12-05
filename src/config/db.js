const mysql = require('mysql2/promise');
require('dotenv').config();

async function connect() {

  if (global.connection && global.connection.state !== 'disconnected')
    return global.connection;

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    waitForConnections: true
  });

  console.log('✅ Conectado ao MySQL!');
  global.connection = connection;
  return connection;
}

module.exports = { connect };
