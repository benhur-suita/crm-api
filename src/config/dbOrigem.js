const mysql = require('mysql2/promise');
require('dotenv').config();

async function connect() {

  if (global.connectionOrigem && global.connectionOrigem.state !== 'disconnected')
    return global.connectionOrigem;

  const connectionOrigem = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: 'crm',
    waitForConnections: true
  });

  console.log('✅ Conectado ao MySQL Origem!');
  global.connectionOrigem = connectionOrigem;
  return connectionOrigem;
}

module.exports = { connect };
