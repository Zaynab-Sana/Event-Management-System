const jwt           = require('jsonwebtoken');
const { getPool, sql } = require('../config/database');

// ── Verify JWT and attach req.user ───────────────────────────
const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer '))
      return res.status(401).json({ success: false, message: 'No token provided.' });

    const token   = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const pool   = getPool();
    const result = await pool.request()
      .input('user_id', sql.Int, decoded.user_id)
      .query(`SELECT u.user_id, u.full_name, u.email, u.avatar_url,
                     r.role_name, u.is_active
              FROM users u
              INNER JOIN roles r ON r.role_id = u.role_id
              WHERE u.user_id = @user_id`);

    if (!result.recordset.length || !result.recordset[0].is_active)
      return res.status(401).json({ success: false, message: 'Account not found or inactive.' });

    req.user = result.recordset[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError')
      return res.status(401).json({ success: false, message: 'Token expired. Please log in again.' });
    return res.status(401).json({ success: false, message: 'Invalid token.' });
  }
};

// ── Role guard ───────────────────────────────────────────────
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role_name))
    return res.status(403).json({ success: false, message: 'Access denied. Insufficient permissions.' });
  next();
};

module.exports = { authenticate, authorize };
