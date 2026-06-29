const sql = require('mssql');
require('dotenv').config();

const config = {
  server:   process.env.DB_SERVER   || 'localhost',
  database: process.env.DB_DATABASE || 'EventManagementDB',
  user:     process.env.DB_USER     || 'sa',
  password: process.env.DB_PASSWORD || '',
  port:     parseInt(process.env.DB_PORT) || 1433,
  options: {
    encrypt:                process.env.DB_ENCRYPT    === 'true',
    trustServerCertificate: process.env.DB_TRUST_CERT !== 'false',
    enableArithAbort:       true,
  },
  pool: {
    max:               10,
    min:               0,
    idleTimeoutMillis: 30000,
  },
  connectionTimeout: 30000,
  requestTimeout:    30000,
};

let pool;

const connectDB = async () => {
  try {
    pool = await sql.connect(config);
    console.log(`✅  Connected to MSSQL: ${process.env.DB_DATABASE}`);
    return pool;
  } catch (err) {
    console.error('❌  DB Connection failed:', err.message);
    process.exit(1);
  }
};

const getPool = () => {
  if (!pool) throw new Error('DB not initialised — call connectDB() first.');
  return pool;
};

module.exports = { connectDB, getPool, sql };
