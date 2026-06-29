const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { getPool, sql } = require('../config/database');

const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// ── POST /api/auth/register ──────────────────────────────────
const register = async (req, res, next) => {
  try {
    const { full_name, email, password, phone, role = 'Attendee' } = req.body;

    if (!full_name?.trim() || !email?.trim() || !password)
      return res.status(400).json({ success: false, message: 'full_name, email and password are required.' });

    if (password.length < 6)
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });

    if (!['Attendee', 'Organizer'].includes(role))
      return res.status(400).json({ success: false, message: 'Invalid role. Choose Attendee or Organizer.' });

    // Email format check
    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRx.test(email))
      return res.status(400).json({ success: false, message: 'Invalid email format.' });

    const hash = await bcrypt.hash(password, 12);
    const pool = getPool();

    const result = await pool.request()
      .input('full_name',     sql.NVarChar(150), full_name.trim())
      .input('email',         sql.VarChar(255),  email.toLowerCase().trim())
      .input('password_hash', sql.VarChar(255),  hash)
      .input('phone',         sql.VarChar(20),   phone || null)
      .input('role_name',     sql.VarChar(50),   role)
      .execute('dbo.RegisterUser');

    const { user_id } = result.recordset[0];
    const token = signToken({ user_id, email: email.toLowerCase().trim(), role });

    res.status(201).json({
      success: true,
      message: 'Registered successfully.',
      token,
      user: { user_id, full_name: full_name.trim(), email: email.toLowerCase().trim(), role },
    });
  } catch (err) {
    if (err.message?.toLowerCase().includes('already registered') || err.number === 50001)
      return res.status(409).json({ success: false, message: 'Email already registered.' });
    next(err);
  }
};

// ── POST /api/auth/login ─────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email?.trim() || !password)
      return res.status(400).json({ success: false, message: 'Email and password are required.' });

    const pool   = getPool();
    const result = await pool.request()
      .input('email', sql.VarChar(255), email.toLowerCase().trim())
      .execute('dbo.LoginUser');

    const user = result.recordset[0];
    if (!user)
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });

    if (!user.is_active)
      return res.status(403).json({ success: false, message: 'Account is deactivated. Contact support.' });

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match)
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });

    const token = signToken({
      user_id: user.user_id,
      email:   user.email,
      role:    user.role_name,
    });

    res.json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: {
        user_id:    user.user_id,
        full_name:  user.full_name,
        email:      user.email,
        role:       user.role_name,
        avatar_url: user.avatar_url,
      },
    });
  } catch (err) { next(err); }
};

// ── GET /api/auth/me ─────────────────────────────────────────
const getMe = async (req, res, next) => {
  try {
    const pool   = getPool();
    const result = await pool.request()
      .input('user_id', sql.Int, req.user.user_id)
      .query(`SELECT u.user_id, u.full_name, u.email, u.phone, u.avatar_url,
                     u.is_active, u.created_at, r.role_name AS role
              FROM users u
              INNER JOIN roles r ON r.role_id = u.role_id
              WHERE u.user_id = @user_id`);

    if (!result.recordset.length)
      return res.status(404).json({ success: false, message: 'User not found.' });

    res.json({ success: true, user: result.recordset[0] });
  } catch (err) { next(err); }
};

// ── PUT /api/auth/profile ────────────────────────────────────
const updateProfile = async (req, res, next) => {
  try {
    const { full_name, phone } = req.body;
    const avatar_url = req.file ? `/uploads/${req.file.filename}` : undefined;

    const pool = getPool();
    const r    = pool.request().input('user_id', sql.Int, req.user.user_id);
    const sets = ['updated_at = GETDATE()'];

    if (full_name?.trim()) { r.input('fn', sql.NVarChar(150), full_name.trim()); sets.push('full_name = @fn'); }
    if (phone)             { r.input('ph', sql.VarChar(20),   phone);            sets.push('phone = @ph'); }
    if (avatar_url)        { r.input('av', sql.VarChar(500),  avatar_url);       sets.push('avatar_url = @av'); }

    if (sets.length === 1)
      return res.status(400).json({ success: false, message: 'No fields to update.' });

    await r.query(`UPDATE users SET ${sets.join(', ')} WHERE user_id = @user_id`);

    // Return updated user
    const updated = await pool.request()
      .input('user_id', sql.Int, req.user.user_id)
      .query(`SELECT u.user_id, u.full_name, u.email, u.phone, u.avatar_url, r.role_name AS role
              FROM users u INNER JOIN roles r ON r.role_id=u.role_id
              WHERE u.user_id=@user_id`);

    res.json({ success: true, message: 'Profile updated.', user: updated.recordset[0] });
  } catch (err) { next(err); }
};

// ── PUT /api/auth/change-password ────────────────────────────
const changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password)
      return res.status(400).json({ success: false, message: 'Both current and new passwords are required.' });

    if (new_password.length < 6)
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });

    const pool = getPool();
    const row  = await pool.request()
      .input('user_id', sql.Int, req.user.user_id)
      .query('SELECT password_hash FROM users WHERE user_id = @user_id');

    if (!row.recordset.length)
      return res.status(404).json({ success: false, message: 'User not found.' });

    const match = await bcrypt.compare(current_password, row.recordset[0].password_hash);
    if (!match)
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });

    const hash = await bcrypt.hash(new_password, 12);
    await pool.request()
      .input('hash',    sql.VarChar(255), hash)
      .input('user_id', sql.Int,          req.user.user_id)
      .query('UPDATE users SET password_hash = @hash, updated_at = GETDATE() WHERE user_id = @user_id');

    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (err) { next(err); }
};

module.exports = { register, login, getMe, updateProfile, changePassword };
