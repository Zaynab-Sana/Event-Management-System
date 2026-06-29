const { getPool, sql } = require('../config/database');
const ExcelJS     = require('exceljs');
const PDFDocument = require('pdfkit');

// ════════════════════════════════════════════════════════════
// ADMIN DASHBOARD
// ════════════════════════════════════════════════════════════
const getDashboard = async (req, res, next) => {
  try {
    const pool = getPool();

    const [summary, topEvents, recentBookings, monthlyRevenue, recentUsers] = await Promise.all([

      // Uses fixed vw_admin_dashboard view
      pool.request().query('SELECT * FROM vw_admin_dashboard'),

      pool.request().query(`
        SELECT TOP 5
          e.event_id, e.title, e.status, e.available_seats, e.total_seats,
          COUNT(DISTINCT b.booking_id) AS total_bookings,
          ISNULL(AVG(CAST(rv.rating AS FLOAT)),0) AS avg_rating,
          ISNULL(SUM(CASE WHEN b.status='confirmed' THEN b.total_amount ELSE 0 END),0) AS revenue
        FROM events e
        LEFT JOIN bookings b  ON b.event_id  = e.event_id
        LEFT JOIN reviews  rv ON rv.event_id = e.event_id AND rv.is_approved=1
        GROUP BY e.event_id, e.title, e.status, e.available_seats, e.total_seats
        ORDER BY total_bookings DESC`),

      pool.request().query(`
        SELECT TOP 10 * FROM vw_bookings_detail
        ORDER BY booked_at DESC`),

      pool.request().query(`
        SELECT
          FORMAT(booked_at, 'yyyy-MM') AS month,
          ISNULL(SUM(total_amount),0)  AS revenue,
          COUNT(*)                     AS bookings
        FROM bookings
        WHERE status='confirmed'
          AND booked_at >= DATEADD(MONTH,-6,GETDATE())
        GROUP BY FORMAT(booked_at,'yyyy-MM')
        ORDER BY month ASC`),

      pool.request().query(`
        SELECT TOP 5
          u.user_id, u.full_name, u.email, u.created_at,
          r.role_name AS role
        FROM users u
        INNER JOIN roles r ON r.role_id = u.role_id
        ORDER BY u.created_at DESC`),
    ]);

    res.json({ success: true, data: {
      summary:         summary.recordset[0]       || {},
      top_events:      topEvents.recordset         || [],
      recent_bookings: recentBookings.recordset    || [],
      monthly_revenue: monthlyRevenue.recordset    || [],
      recent_users:    recentUsers.recordset       || [],
    }});
  } catch (err) { next(err); }
};

// ── Organizer Dashboard ──────────────────────────────────────
const getOrganizerDashboard = async (req, res, next) => {
  try {
    const pool        = getPool();
    const organizerId = req.user.user_id;

    const [summary, myEvents, monthlyRevenue, recentBookings] = await Promise.all([
      pool.request().input('organizer_id', sql.Int, organizerId).query(`
        SELECT
          COUNT(DISTINCT e.event_id)                                            AS total_events,
          COUNT(DISTINCT CASE WHEN e.status IN ('published','upcoming') THEN e.event_id END) AS active_events,
          COUNT(DISTINCT b.booking_id)                                          AS total_bookings,
          ISNULL(SUM(CASE WHEN b.status='confirmed' THEN b.total_amount ELSE 0 END),0) AS total_revenue
        FROM events e
        LEFT JOIN bookings b ON b.event_id = e.event_id
        WHERE e.organizer_id = @organizer_id`),

      pool.request().input('organizer_id', sql.Int, organizerId).query(`
        SELECT TOP 5
          e.event_id, e.title, e.status, e.start_datetime, e.available_seats, e.total_seats,
          COUNT(DISTINCT b.booking_id) AS total_bookings,
          ISNULL(SUM(CASE WHEN b.status='confirmed' THEN b.total_amount ELSE 0 END),0) AS revenue
        FROM events e
        LEFT JOIN bookings b ON b.event_id = e.event_id
        WHERE e.organizer_id = @organizer_id
        GROUP BY e.event_id, e.title, e.status, e.start_datetime, e.available_seats, e.total_seats
        ORDER BY e.start_datetime DESC`),

      pool.request().input('organizer_id', sql.Int, organizerId).query(`
        SELECT
          FORMAT(b.booked_at,'yyyy-MM') AS month,
          ISNULL(SUM(b.total_amount),0) AS revenue,
          COUNT(*)                      AS bookings
        FROM bookings b
        INNER JOIN events e ON e.event_id = b.event_id
        WHERE e.organizer_id = @organizer_id
          AND b.status='confirmed'
          AND b.booked_at >= DATEADD(MONTH,-6,GETDATE())
        GROUP BY FORMAT(b.booked_at,'yyyy-MM')
        ORDER BY month ASC`),

      pool.request().input('organizer_id', sql.Int, organizerId).query(`
        SELECT TOP 8 b.*
        FROM vw_bookings_detail b
        INNER JOIN events e ON e.event_id = b.event_id
        WHERE e.organizer_id = @organizer_id
        ORDER BY b.booked_at DESC`),
    ]);

    res.json({ success: true, data: {
      summary:         summary.recordset[0]     || {},
      my_events:       myEvents.recordset       || [],
      monthly_revenue: monthlyRevenue.recordset || [],
      recent_bookings: recentBookings.recordset || [],
    }});
  } catch (err) { next(err); }
};

// ════════════════════════════════════════════════════════════
// USERS MANAGEMENT
// ════════════════════════════════════════════════════════════
const getAllUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, role } = req.query;
    const pool   = getPool();
    const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);

    const r = pool.request()
      .input('limit',  sql.Int, parseInt(limit))
      .input('offset', sql.Int, offset);

    const conditions = [];
    if (search?.trim()) {
      r.input('s', sql.NVarChar(300), `%${search.trim()}%`);
      conditions.push('(u.full_name LIKE @s OR u.email LIKE @s)');
    }
    if (role) {
      r.input('r', sql.VarChar(50), role);
      conditions.push('ro.role_name = @r');
    }
    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    const result = await r.query(`
      SELECT
        u.user_id, u.full_name, u.email, u.phone, u.is_active, u.created_at,
        ro.role_name,
        COUNT(DISTINCT b.booking_id) AS total_bookings,
        ISNULL(SUM(CASE WHEN b.status='confirmed' THEN b.total_amount ELSE 0 END),0) AS total_spent
      FROM users u
      INNER JOIN roles ro ON ro.role_id = u.role_id
      LEFT  JOIN bookings b ON b.user_id = u.user_id
      ${where}
      GROUP BY u.user_id, u.full_name, u.email, u.phone, u.is_active, u.created_at, ro.role_name
      ORDER BY u.created_at DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`);

    // Count
    const countR = pool.request();
    if (search?.trim()) countR.input('s', sql.NVarChar(300), `%${search.trim()}%`);
    if (role) countR.input('r', sql.VarChar(50), role);
    const countResult = await countR.query(`
      SELECT COUNT(*) AS total
      FROM users u INNER JOIN roles ro ON ro.role_id=u.role_id ${where}`);

    res.json({
      success: true,
      data:  result.recordset,
      total: countResult.recordset[0].total,
      page:  parseInt(page),
      pages: Math.ceil(countResult.recordset[0].total / parseInt(limit)),
    });
  } catch (err) { next(err); }
};

const toggleUserStatus = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    if (userId === req.user.user_id)
      return res.status(400).json({ success: false, message: 'Cannot deactivate your own account.' });

    const pool = getPool();
    const result = await pool.request()
      .input('user_id', sql.Int, userId)
      .query(`UPDATE users SET is_active = 1-is_active, updated_at=GETDATE()
              OUTPUT INSERTED.is_active
              WHERE user_id=@user_id`);

    const isActive = result.recordset[0]?.is_active;
    res.json({ success: true, message: `User ${isActive ? 'activated' : 'deactivated'}.`, is_active: isActive });
  } catch (err) { next(err); }
};

// ════════════════════════════════════════════════════════════
// NOTIFICATIONS
// ════════════════════════════════════════════════════════════
const getNotifications = async (req, res, next) => {
  try {
    const pool   = getPool();
    const result = await pool.request()
      .input('user_id', sql.Int, req.user.user_id)
      .query(`SELECT TOP 50 notification_id, title, message, type, is_read, related_id, related_type, created_at
              FROM notifications
              WHERE user_id = @user_id
              ORDER BY created_at DESC`);

    const unread = result.recordset.filter(n => !n.is_read).length;
    res.json({ success: true, data: result.recordset, unread_count: unread });
  } catch (err) { next(err); }
};

const markNotificationRead = async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.request()
      .input('id',      sql.Int, parseInt(req.params.id))
      .input('user_id', sql.Int, req.user.user_id)
      .query('UPDATE notifications SET is_read=1 WHERE notification_id=@id AND user_id=@user_id');
    res.json({ success: true, message: 'Marked as read.' });
  } catch (err) { next(err); }
};

// FIX: separate route handler for "mark ALL read"
const markAllNotificationsRead = async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.request()
      .input('user_id', sql.Int, req.user.user_id)
      .query('UPDATE notifications SET is_read=1 WHERE user_id=@user_id AND is_read=0');
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) { next(err); }
};

// ════════════════════════════════════════════════════════════
// REVIEWS
// ════════════════════════════════════════════════════════════
const createReview = async (req, res, next) => {
  try {
    const { event_id, booking_id, rating, review_text } = req.body;

    if (!event_id || !booking_id || !rating)
      return res.status(400).json({ success: false, message: 'event_id, booking_id, and rating are required.' });

    const r = parseInt(rating);
    if (isNaN(r) || r < 1 || r > 5)
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5.' });

    const pool = getPool();
    const bk = await pool.request()
      .input('booking_id', sql.Int, parseInt(booking_id))
      .input('user_id',    sql.Int, req.user.user_id)
      .query(`SELECT 1 FROM bookings
              WHERE booking_id=@booking_id AND user_id=@user_id
                AND status IN ('confirmed','attended')`);

    if (!bk.recordset.length)
      return res.status(400).json({ success: false, message: 'You must have a valid booking to submit a review.' });

    await pool.request()
      .input('event_id',   sql.Int,             parseInt(event_id))
      .input('user_id',    sql.Int,             req.user.user_id)
      .input('booking_id', sql.Int,             parseInt(booking_id))
      .input('rating',     sql.TinyInt,         r)
      .input('review',     sql.NVarChar(2000),  review_text || null)
      .query(`INSERT INTO reviews (event_id, user_id, booking_id, rating, review_text)
              VALUES (@event_id, @user_id, @booking_id, @rating, @review)`);

    res.status(201).json({ success: true, message: 'Review submitted. Pending moderation.' });
  } catch (err) {
    if (err.message?.includes('UNIQUE') || err.message?.includes('uq_review'))
      return res.status(409).json({ success: false, message: 'You have already reviewed this booking.' });
    next(err);
  }
};

const getEventReviews = async (req, res, next) => {
  try {
    const pool   = getPool();
    const result = await pool.request()
      .input('event_id', sql.Int, parseInt(req.params.event_id))
      .query(`SELECT r.review_id, r.rating, r.review_text, r.created_at,
                     u.full_name, u.avatar_url
              FROM reviews r
              INNER JOIN users u ON u.user_id = r.user_id
              WHERE r.event_id=@event_id AND r.is_approved=1
              ORDER BY r.created_at DESC`);
    res.json({ success: true, data: result.recordset });
  } catch (err) { next(err); }
};

const moderateReview = async (req, res, next) => {
  try {
    const { approve } = req.body;
    const pool = getPool();
    await pool.request()
      .input('review_id',  sql.Int, parseInt(req.params.id))
      .input('is_approved', sql.Bit, approve ? 1 : 0)
      .query('UPDATE reviews SET is_approved=@is_approved WHERE review_id=@review_id');
    res.json({ success: true, message: `Review ${approve ? 'approved' : 'rejected'}.` });
  } catch (err) { next(err); }
};

// ════════════════════════════════════════════════════════════
// REPORTS
// ════════════════════════════════════════════════════════════
const getRevenueReport = async (req, res, next) => {
  try {
    const { start_date, end_date } = req.query;
    const pool         = getPool();
    const organizer_id = req.user.role_name === 'Organizer' ? req.user.user_id : null;

    const result = await pool.request()
      .input('organizer_id', sql.Int,  organizer_id)
      .input('start_date',   sql.Date, start_date ? new Date(start_date) : null)
      .input('end_date',     sql.Date, end_date   ? new Date(end_date)   : null)
      .execute('dbo.GenerateRevenueReport');

    // Monthly aggregation for charts
    const monthly = await pool.request()
      .input('organizer_id', sql.Int, organizer_id)
      .query(`
        SELECT
          FORMAT(b.booked_at,'yyyy-MM') AS month,
          ISNULL(SUM(b.total_amount),0) AS revenue,
          COUNT(*)                      AS bookings
        FROM bookings b
        INNER JOIN events e ON e.event_id = b.event_id
        WHERE b.status='confirmed'
          AND (@organizer_id IS NULL OR e.organizer_id = @organizer_id)
          AND b.booked_at >= DATEADD(MONTH,-12,GETDATE())
        GROUP BY FORMAT(b.booked_at,'yyyy-MM')
        ORDER BY month ASC`);

    res.json({
      success: true,
      data:          result.recordset,
      monthly_chart: monthly.recordset,
    });
  } catch (err) { next(err); }
};

const exportRevenueExcel = async (req, res, next) => {
  try {
    const { start_date, end_date } = req.query;
    const pool         = getPool();
    const organizer_id = req.user.role_name === 'Organizer' ? req.user.user_id : null;

    const result = await pool.request()
      .input('organizer_id', sql.Int,  organizer_id)
      .input('start_date',   sql.Date, start_date ? new Date(start_date) : null)
      .input('end_date',     sql.Date, end_date   ? new Date(end_date)   : null)
      .execute('dbo.GenerateRevenueReport');

    const wb = new ExcelJS.Workbook();
    wb.creator = 'EventHub';
    const ws = wb.addWorksheet('Revenue Report');

    ws.columns = [
      { header: 'Event',          key: 'event_title',        width: 35 },
      { header: 'Category',       key: 'category',           width: 18 },
      { header: 'Organizer',      key: 'organizer',          width: 25 },
      { header: 'Bookings',       key: 'total_bookings',     width: 12 },
      { header: 'Tickets Sold',   key: 'tickets_sold',       width: 14 },
      { header: 'Capacity',       key: 'total_capacity',     width: 12 },
      { header: 'Occupancy %',    key: 'occupancy_rate_pct', width: 14 },
      { header: 'Gross Revenue',  key: 'gross_revenue',      width: 16 },
      { header: 'Refunded',       key: 'refunded_amount',    width: 14 },
      { header: 'Net Revenue',    key: 'net_revenue',        width: 16 },
      { header: 'Avg Rating',     key: 'avg_rating',         width: 12 },
    ];

    ws.getRow(1).font  = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF16a34a' } };

    result.recordset.forEach(row => {
      ws.addRow({
        ...row,
        gross_revenue:   Number(row.gross_revenue   || 0).toFixed(2),
        refunded_amount: Number(row.refunded_amount || 0).toFixed(2),
        net_revenue:     Number(row.net_revenue     || 0).toFixed(2),
        avg_rating:      row.avg_rating ? Number(row.avg_rating).toFixed(1) : 'N/A',
      });
    });

    // Total row
    const totals = result.recordset.reduce((acc, r) => ({
      total_bookings: acc.total_bookings + (r.total_bookings || 0),
      tickets_sold:   acc.tickets_sold   + (r.tickets_sold   || 0),
      gross_revenue:  acc.gross_revenue  + (r.gross_revenue  || 0),
      net_revenue:    acc.net_revenue    + (r.net_revenue    || 0),
    }), { total_bookings: 0, tickets_sold: 0, gross_revenue: 0, net_revenue: 0 });

    const totalRow = ws.addRow({ event_title: 'TOTAL', ...totals });
    totalRow.font = { bold: true };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="revenue-report-${Date.now()}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) { next(err); }
};

const exportRevenuePDF = async (req, res, next) => {
  try {
    const { start_date, end_date } = req.query;
    const pool         = getPool();
    const organizer_id = req.user.role_name === 'Organizer' ? req.user.user_id : null;

    const result = await pool.request()
      .input('organizer_id', sql.Int,  organizer_id)
      .input('start_date',   sql.Date, start_date ? new Date(start_date) : null)
      .input('end_date',     sql.Date, end_date   ? new Date(end_date)   : null)
      .execute('dbo.GenerateRevenueReport');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="revenue-report-${Date.now()}.pdf"`);

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    // Header
    doc.fontSize(22).fillColor('#16a34a').text('EventHub — Revenue Report', { align: 'center' });
    doc.fontSize(10).fillColor('#666').text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
    if (start_date || end_date)
      doc.text(`Period: ${start_date || 'All time'} → ${end_date || 'Present'}`, { align: 'center' });
    doc.moveDown(2);

    // Summary
    const totalRevenue = result.recordset.reduce((s, r) => s + (r.net_revenue || 0), 0);
    doc.fontSize(14).fillColor('#111').text('Summary', { underline: true });
    doc.fontSize(10).fillColor('#333')
       .text(`Total Events: ${result.recordset.length}`)
       .text(`Total Net Revenue: PKR ${totalRevenue.toLocaleString()}`);
    doc.moveDown();

    // Events
    doc.fontSize(14).fillColor('#111').text('Event Breakdown', { underline: true });
    doc.moveDown(0.5);

    result.recordset.forEach((row, i) => {
      doc.fontSize(11).fillColor('#16a34a').text(`${i + 1}. ${row.event_title}`);
      doc.fontSize(9).fillColor('#444')
         .text(`  Category: ${row.category}  |  Organizer: ${row.organizer}`)
         .text(`  Bookings: ${row.total_bookings}  |  Tickets: ${row.tickets_sold}  |  Occupancy: ${row.occupancy_rate_pct}%`)
         .text(`  Gross: PKR ${Number(row.gross_revenue || 0).toLocaleString()}  |  Net: PKR ${Number(row.net_revenue || 0).toLocaleString()}`)
         .text(`  Avg Rating: ${row.avg_rating ? Number(row.avg_rating).toFixed(1) + ' ★' : 'N/A'}`);
      doc.moveDown(0.5);
    });

    doc.end();
  } catch (err) { next(err); }
};

// ── Global Search ─────────────────────────────────────────────
const globalSearch = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q?.trim() || q.trim().length < 2)
      return res.json({ success: true, data: { events: [], users: [] } });

    const pool   = getPool();
    const search = `%${q.trim()}%`;

    const [events, users] = await Promise.all([
      pool.request().input('s', sql.NVarChar(300), search).query(`
        SELECT TOP 8
          e.event_id, e.title, e.status, e.start_datetime,
          ec.name AS category_name, v.city
        FROM events e
        INNER JOIN event_categories ec ON ec.category_id = e.category_id
        INNER JOIN venues v            ON v.venue_id     = e.venue_id
        WHERE (e.title LIKE @s OR e.description LIKE @s)
          AND e.status NOT IN ('cancelled','draft')
        ORDER BY e.start_datetime`),

      req.user.role_name === 'Admin'
        ? pool.request().input('s', sql.NVarChar(300), search).query(`
            SELECT TOP 5 u.user_id, u.full_name, u.email, r.role_name AS role
            FROM users u INNER JOIN roles r ON r.role_id = u.role_id
            WHERE u.full_name LIKE @s OR u.email LIKE @s`)
        : Promise.resolve({ recordset: [] }),
    ]);

    res.json({ success: true, data: { events: events.recordset, users: users.recordset } });
  } catch (err) { next(err); }
};

module.exports = {
  getDashboard,
  getOrganizerDashboard,
  getAllUsers,
  toggleUserStatus,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  createReview,
  getEventReviews,
  moderateReview,
  getRevenueReport,
  exportRevenueExcel,
  exportRevenuePDF,
  globalSearch,
};
