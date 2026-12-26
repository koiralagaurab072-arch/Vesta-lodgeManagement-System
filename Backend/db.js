const mysql = require('mysql2');

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  ssl:
    process.env.DB_SSL === 'true'
      ? { minVersion: 'TLSv1.2', rejectUnauthorized: true }
      : undefined,
};

const dbName = process.env.DB_NAME || 'Vesta';

const conn = mysql.createConnection(dbConfig);
conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``, (err) => {
  if (err) {
    console.log('Database creation Failed', err.message);
    return;
  }
  console.log('Database created sucessfully');
  conn.end();
});

const db = mysql.createPool({
  ...dbConfig,
  database: dbName,
});

module.exports = db;