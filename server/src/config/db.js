import mysql from 'mysql2/promise';

// One shared connection pool for the whole app.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true, // needed for MySQL 8 on localhost
  waitForConnections: true,
  connectionLimit: 10,
});

export default pool;
