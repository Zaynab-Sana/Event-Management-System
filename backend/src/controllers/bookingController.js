const { getPool, sql } = require('../config/database');

// ── POST /api/bookings ───────────────────────────────────────
const createBooking = async (req, res, next) => {
  try {
    const { event_id, ticket_id, quantity = 1 } = req.body;

    if (!event_id || !ticket_id)
      return res.status(400).json({ success: false, message: 'event_id and ticket_id are required.' });

    const qty = parseInt(quantity);
    if (isNaN(qty) || qty < 1 || qty > 10)
      return res.status(400).json({ success: false, message: 'Quantity must be between 1 and 10.' });

    const pool   = getPool();
    const result = await pool.request()
      .input('user_id',   sql.Int, req.user.user_id)
      .input('event_id',  sql.Int, parseInt(event_id))
      .input('ticket_id', sql.Int, parseInt(ticket_id))
      .input('quantity',  sql.Int, qty)
      .execute('dbo.BookTicket');

    res.status(201).json({ success: true, message: 'Booking confirmed!', data: result.recordset[0] });
  } catch (err) {
    if (err.number >= 50000)
      return res.status(400).json({ success: false, message: err.message });
    next(err);
  }
};

// ── GET /api/bookings/my ─────────────────────────────────────
const getMyBookings = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const pool   = getPool();
    const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);

    const r    = pool.request()
      .input('user_id', sql.Int, req.user.user_id)
      .input('limit',   sql.Int, parseInt(limit))
      .input('offset',  sql.Int, offset);

    let where = 'WHERE b.user_id = @user_id';
    if (status) { r.input('status', sql.VarChar(20), status); where += ' AND b.booking_status = @status'; }

    const result = await r.query(`
      SELECT * FROM vw_bookings_detail b
      ${where}
      ORDER BY b.booked_at DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);

    // Count
    const countR = pool.request().input('user_id', sql.Int, req.user.user_id);
    if (status) countR.input('status', sql.VarChar(20), status);
    const countQ = `SELECT COUNT(*) AS total FROM vw_bookings_detail b ${where}`;
    const countResult = await countR.query(countQ);

    res.json({
      success: true,
      data:  result.recordset,
      total: countResult.recordset[0].total,
      page:  parseInt(page),
    });
  } catch (err) { next(err); }
};

// ── GET /api/bookings/admin/all ──────────────────────────────
const getAllBookings = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, event_id, status, search } = req.query;
    const pool   = getPool();
    const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);

    const r    = pool.request()
      .input('limit',  sql.Int, parseInt(limit))
      .input('offset', sql.Int, offset);

    const conditions = [];
    if (event_id) { r.input('event_id', sql.Int, parseInt(event_id)); conditions.push('b.event_id = @event_id'); }
    if (status)   { r.input('status',   sql.VarChar(20), status);     conditions.push('b.booking_status = @status'); }
    if (search?.trim()) {
      r.input('search', sql.NVarChar(300), `%${search.trim()}%`);
      conditions.push('(b.attendee_name LIKE @search OR b.event_title LIKE @search OR b.booking_ref LIKE @search)');
    }

    // Organizer can only see their own events' bookings
    if (req.user.role_name === 'Organizer') {
      r.input('organizer_id', sql.Int, req.user.user_id);
      conditions.push(`b.event_id IN (SELECT event_id FROM events WHERE organizer_id = @organizer_id)`);
    }

    const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    const result = await r.query(`
      SELECT * FROM vw_bookings_detail b
      ${where}
      ORDER BY b.booked_at DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);

    // Count (separate request)
    const countR = pool.request();
    if (event_id) countR.input('event_id', sql.Int, parseInt(event_id));
    if (status)   countR.input('status',   sql.VarChar(20), status);
    if (search?.trim()) countR.input('search', sql.NVarChar(300), `%${search.trim()}%`);
    if (req.user.role_name === 'Organizer') countR.input('organizer_id', sql.Int, req.user.user_id);

    const countResult = await countR.query(`SELECT COUNT(*) AS total FROM vw_bookings_detail b ${where}`);

    res.json({
      success: true,
      data:  result.recordset,
      total: countResult.recordset[0].total,
      page:  parseInt(page),
      pages: Math.ceil(countResult.recordset[0].total / parseInt(limit)),
    });
  } catch (err) { next(err); }
};

// ── GET /api/bookings/:id ────────────────────────────────────
const getBooking = async (req, res, next) => {
  try {
    const bookingId = parseInt(req.params.id);
    if (isNaN(bookingId)) return res.status(400).json({ success: false, message: 'Invalid booking ID.' });

    const pool   = getPool();
    const r      = pool.request()
      .input('booking_id', sql.Int, bookingId)
      .input('user_id',    sql.Int, req.user.user_id);

    let query = 'SELECT * FROM vw_bookings_detail WHERE booking_id = @booking_id';
    if (req.user.role_name !== 'Admin') {
      query += ' AND user_id = @user_id';
    }

    const result = await r.query(query);
    if (!result.recordset.length)
      return res.status(404).json({ success: false, message: 'Booking not found.' });

    res.json({ success: true, data: result.recordset[0] });
  } catch (err) { next(err); }
};

// ── DELETE /api/bookings/:id ─────────────────────────────────
const cancelBooking = async (req, res, next) => {
  try {
    const bookingId = parseInt(req.params.id);
    if (isNaN(bookingId)) return res.status(400).json({ success: false, message: 'Invalid booking ID.' });

    const { reason } = req.body || {};
    const pool = getPool();

    const result = await pool.request()
      .input('booking_id', sql.Int,           bookingId)
      .input('user_id',    sql.Int,           req.user.user_id)
      .input('reason',     sql.NVarChar(500), reason || null)
      .execute('dbo.CancelBooking');

    res.json({ success: true, message: result.recordset[0]?.message || 'Booking cancelled.' });
  } catch (err) {
    if (err.number >= 50000)
      return res.status(400).json({ success: false, message: err.message });
    next(err);
  }
};

module.exports = { createBooking, getMyBookings, getBooking, cancelBooking, getAllBookings };
