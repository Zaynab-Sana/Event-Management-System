const { getPool, sql } = require('../config/database');

// ── GET /api/events ──────────────────────────────────────────
// Server-side filtering: search, category, is_free, is_online, status
// Sorting: start_datetime, price, created_at, name, revenue
// Direction: asc / desc
const getEvents = async (req, res, next) => {
  try {
    const {
      search, category, is_free, is_online,
      status = 'published,upcoming,ongoing',
      sort = 'start_datetime', dir = 'asc',
      page = 1, limit = 12,
      min_price, max_price,
      organizer_id,
    } = req.query;

    const pageNum  = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset   = (pageNum - 1) * limitNum;

    const pool = getPool();
    const r    = pool.request()
      .input('limit',  sql.Int, limitNum)
      .input('offset', sql.Int, offset);

    // Build WHERE
    const conditions = [];
    // Status — whitelist to prevent injection
    const allowed_statuses = ['draft','published','upcoming','ongoing','completed','cancelled','all'];
    const statuses = status === 'all'
      ? ['draft','published','upcoming','ongoing','completed','cancelled']
      : status.split(',').map(s => s.trim()).filter(s => allowed_statuses.includes(s));

    if (statuses.length > 0) {
      conditions.push(`e.status IN (${statuses.map(s => `'${s}'`).join(',')})`);
    }

    if (search?.trim()) {
      r.input('search', sql.NVarChar(300), `%${search.trim()}%`);
      conditions.push('(e.title LIKE @search OR e.description LIKE @search OR u.full_name LIKE @search)');
    }
    if (category && !isNaN(parseInt(category))) {
      r.input('category_id', sql.Int, parseInt(category));
      conditions.push('e.category_id = @category_id');
    }
    if (is_free === '1') conditions.push('e.is_free = 1');
    if (is_free === '0') conditions.push('e.is_free = 0');
    if (is_online === '1') conditions.push('v.is_online = 1');
    if (is_online === '0') conditions.push('v.is_online = 0');
    if (min_price && !isNaN(parseFloat(min_price))) {
      r.input('min_price', sql.Decimal(10,2), parseFloat(min_price));
      conditions.push('e.ticket_price >= @min_price');
    }
    if (max_price && !isNaN(parseFloat(max_price))) {
      r.input('max_price', sql.Decimal(10,2), parseFloat(max_price));
      conditions.push('e.ticket_price <= @max_price');
    }
    if (organizer_id && !isNaN(parseInt(organizer_id))) {
      r.input('organizer_id', sql.Int, parseInt(organizer_id));
      conditions.push('e.organizer_id = @organizer_id');
    }

    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    // ORDER BY — whitelist
    const sortMap = {
      start_datetime: 'e.start_datetime',
      created_at:     'e.created_at',
      price:          'e.ticket_price',
      name:           'e.title',
      revenue:        'total_revenue',
      bookings:       'total_bookings',
    };
    const orderCol = sortMap[sort] || 'e.start_datetime';
    const orderDir = dir?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';

    const dataQuery = `
      SELECT
        e.event_id, e.title, e.slug, e.banner_url, e.start_datetime, e.end_datetime,
        e.ticket_price, e.total_seats, e.available_seats, e.status, e.is_free,
        ec.name       AS category_name,
        v.name        AS venue_name, v.city, v.is_online,
        u.full_name   AS organizer_name,
        u.user_id     AS organizer_id,
        ISNULL(AVG(CAST(rv.rating AS FLOAT)), 0) AS avg_rating,
        COUNT(DISTINCT rv.review_id)             AS review_count,
        COUNT(DISTINCT b.booking_id)             AS total_bookings,
        ISNULL(SUM(CASE WHEN b.status='confirmed' THEN b.total_amount ELSE 0 END), 0) AS total_revenue
      FROM events e
      INNER JOIN event_categories ec ON ec.category_id = e.category_id
      INNER JOIN venues v            ON v.venue_id     = e.venue_id
      INNER JOIN users u             ON u.user_id      = e.organizer_id
      LEFT  JOIN reviews rv          ON rv.event_id    = e.event_id AND rv.is_approved = 1
      LEFT  JOIN bookings b          ON b.event_id     = e.event_id
      ${whereClause}
      GROUP BY
        e.event_id, e.title, e.slug, e.banner_url, e.start_datetime, e.end_datetime,
        e.ticket_price, e.total_seats, e.available_seats, e.status, e.is_free,
        ec.name, v.name, v.city, v.is_online, u.full_name, u.user_id
      ORDER BY ${orderCol} ${orderDir}
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`;

    // Count query (separate request to avoid param conflicts)
    const countPool = getPool();
    const countReq  = countPool.request();
    if (statuses.length > 0) {} // no param needed, already in literal
    if (search?.trim()) countReq.input('search', sql.NVarChar(300), `%${search.trim()}%`);
    if (category && !isNaN(parseInt(category))) countReq.input('category_id', sql.Int, parseInt(category));
    if (min_price && !isNaN(parseFloat(min_price))) countReq.input('min_price', sql.Decimal(10,2), parseFloat(min_price));
    if (max_price && !isNaN(parseFloat(max_price))) countReq.input('max_price', sql.Decimal(10,2), parseFloat(max_price));
    if (organizer_id && !isNaN(parseInt(organizer_id))) countReq.input('organizer_id', sql.Int, parseInt(organizer_id));

    const countQuery = `
      SELECT COUNT(DISTINCT e.event_id) AS total
      FROM events e
      INNER JOIN event_categories ec ON ec.category_id = e.category_id
      INNER JOIN venues v            ON v.venue_id     = e.venue_id
      INNER JOIN users u             ON u.user_id      = e.organizer_id
      ${whereClause}`;

    const [dataResult, countResult] = await Promise.all([
      r.query(dataQuery),
      countReq.query(countQuery),
    ]);

    res.json({
      success: true,
      data:  dataResult.recordset,
      total: countResult.recordset[0].total,
      page:  pageNum,
      pages: Math.ceil(countResult.recordset[0].total / limitNum),
    });
  } catch (err) { next(err); }
};

// ── GET /api/events/:id ──────────────────────────────────────
const getEvent = async (req, res, next) => {
  try {
    const eventId = parseInt(req.params.id);
    if (isNaN(eventId)) return res.status(400).json({ success: false, message: 'Invalid event ID.' });

    const pool   = getPool();
    const result = await pool.request()
      .input('event_id', sql.Int, eventId)
      .query('SELECT * FROM vw_events_full WHERE event_id = @event_id');

    if (!result.recordset.length)
      return res.status(404).json({ success: false, message: 'Event not found.' });

    const [tickets, sessions, reviews] = await Promise.all([
      pool.request().input('event_id', sql.Int, eventId)
        .query('SELECT * FROM tickets WHERE event_id = @event_id ORDER BY price'),
      pool.request().input('event_id', sql.Int, eventId)
        .query('SELECT * FROM event_sessions WHERE event_id = @event_id ORDER BY start_time'),
      pool.request().input('event_id', sql.Int, eventId)
        .query(`SELECT r.review_id, r.rating, r.review_text, r.created_at,
                       u.full_name, u.avatar_url
                FROM reviews r
                INNER JOIN users u ON u.user_id = r.user_id
                WHERE r.event_id = @event_id AND r.is_approved = 1
                ORDER BY r.created_at DESC`),
    ]);

    res.json({
      success: true,
      data: {
        ...result.recordset[0],
        tickets:  tickets.recordset,
        sessions: sessions.recordset,
        reviews:  reviews.recordset,
      },
    });
  } catch (err) { next(err); }
};

// ── POST /api/events ─────────────────────────────────────────
const createEvent = async (req, res, next) => {
  try {
    const {
      category_id, venue_id, title, description,
      start_datetime, end_datetime,
      ticket_price = 0, total_seats,
      status = 'draft', ticket_type = 'General',
      sessions, // JSON string of session array
    } = req.body;

    // Required field validation
    if (!title?.trim() || !category_id || !venue_id || !start_datetime || !end_datetime || !total_seats)
      return res.status(400).json({ success: false, message: 'title, category_id, venue_id, start_datetime, end_datetime, total_seats are required.' });

    // Date validations
    const startDt = new Date(start_datetime);
    const endDt   = new Date(end_datetime);
    const now     = new Date();

    if (isNaN(startDt.getTime()) || isNaN(endDt.getTime()))
      return res.status(400).json({ success: false, message: 'Invalid date format.' });

    if (startDt <= now)
      return res.status(400).json({ success: false, message: 'Event start date must be in the future.' });

    if (endDt <= startDt)
      return res.status(400).json({ success: false, message: 'End time must be after start time.' });

    const banner_url = req.file ? `/uploads/${req.file.filename}` : null;
    const pool       = getPool();

    const result = await pool.request()
      .input('organizer_id',   sql.Int,              req.user.user_id)
      .input('category_id',    sql.Int,              parseInt(category_id))
      .input('venue_id',       sql.Int,              parseInt(venue_id))
      .input('title',          sql.NVarChar(300),    title.trim())
      .input('description',    sql.NVarChar(sql.MAX), description || null)
      .input('banner_url',     sql.VarChar(500),     banner_url)
      .input('start_datetime', sql.DateTime2,        startDt)
      .input('end_datetime',   sql.DateTime2,        endDt)
      .input('ticket_price',   sql.Decimal(10,2),    parseFloat(ticket_price) || 0)
      .input('total_seats',    sql.Int,              parseInt(total_seats))
      .input('status',         sql.VarChar(20),      status)
      .input('ticket_type',    sql.VarChar(100),     ticket_type)
      .execute('dbo.CreateEvent');

    const { event_id } = result.recordset[0];

    // Create sessions if provided
    if (sessions) {
      let sessionArr = [];
      try { sessionArr = typeof sessions === 'string' ? JSON.parse(sessions) : sessions; } catch (_) {}

      for (const s of sessionArr) {
        const sStart = new Date(s.start_time);
        const sEnd   = new Date(s.end_time);
        const duration = (sEnd - sStart) / 60000; // minutes

        if (duration > 30) {
          // Skip sessions exceeding 30 min (or throw if strict)
          continue;
        }
        if (sStart < startDt || sEnd > endDt) continue;

        await pool.request()
          .input('event_id',     sql.Int,           event_id)
          .input('title',        sql.NVarChar(200),  s.title || 'Session')
          .input('speaker',      sql.NVarChar(150),  s.speaker_name || null)
          .input('desc',         sql.NVarChar(1000), s.description  || null)
          .input('start_time',   sql.DateTime2,     sStart)
          .input('end_time',     sql.DateTime2,     sEnd)
          .input('room',         sql.NVarChar(100),  s.room || null)
          .query(`INSERT INTO event_sessions (event_id, title, speaker_name, description, start_time, end_time, room)
                  VALUES (@event_id, @title, @speaker, @desc, @start_time, @end_time, @room)`);
      }
    }

    res.status(201).json({
      success: true,
      message: 'Event created successfully.',
      event_id,
      slug: result.recordset[0].slug,
    });
  } catch (err) {
    if (err.number >= 50000) return res.status(400).json({ success: false, message: err.message });
    next(err);
  }
};

// ── PUT /api/events/:id ──────────────────────────────────────
const updateEvent = async (req, res, next) => {
  try {
    const eventId = parseInt(req.params.id);
    if (isNaN(eventId)) return res.status(400).json({ success: false, message: 'Invalid event ID.' });

    const pool = getPool();

    // Ownership check
    if (req.user.role_name !== 'Admin') {
      const own = await pool.request()
        .input('event_id',     sql.Int, eventId)
        .input('organizer_id', sql.Int, req.user.user_id)
        .query('SELECT 1 FROM events WHERE event_id=@event_id AND organizer_id=@organizer_id');
      if (!own.recordset.length)
        return res.status(403).json({ success: false, message: 'You do not own this event.' });
    }

    const {
      title, description, start_datetime, end_datetime,
      ticket_price, total_seats, status, category_id, venue_id,
    } = req.body;
    const banner_url = req.file ? `/uploads/${req.file.filename}` : undefined;

    // Date validation if provided
    if (start_datetime && end_datetime) {
      const s = new Date(start_datetime);
      const e = new Date(end_datetime);
      if (e <= s)
        return res.status(400).json({ success: false, message: 'End time must be after start time.' });
    }

    const r    = pool.request().input('event_id', sql.Int, eventId);
    const sets = ['updated_at = GETDATE()'];

    if (title?.trim())        { r.input('t',  sql.NVarChar(300),    title.trim());          sets.push('title=@t'); }
    if (description != null)  { r.input('d',  sql.NVarChar(sql.MAX), description);           sets.push('description=@d'); }
    if (start_datetime)       { r.input('sd', sql.DateTime2,        new Date(start_datetime)); sets.push('start_datetime=@sd'); }
    if (end_datetime)         { r.input('ed', sql.DateTime2,        new Date(end_datetime));   sets.push('end_datetime=@ed'); }
    if (ticket_price != null) { r.input('tp', sql.Decimal(10,2),    parseFloat(ticket_price)); sets.push('ticket_price=@tp'); }
    if (total_seats)          { r.input('ts', sql.Int,              parseInt(total_seats));     sets.push('total_seats=@ts'); }
    if (status)               { r.input('st', sql.VarChar(20),      status);                    sets.push('status=@st'); }
    if (category_id)          { r.input('ci', sql.Int,              parseInt(category_id));     sets.push('category_id=@ci'); }
    if (venue_id)             { r.input('vi', sql.Int,              parseInt(venue_id));         sets.push('venue_id=@vi'); }
    if (banner_url)           { r.input('bu', sql.VarChar(500),     banner_url);                sets.push('banner_url=@bu'); }

    if (sets.length === 1)
      return res.status(400).json({ success: false, message: 'No fields to update.' });

    await r.query(`UPDATE events SET ${sets.join(', ')} WHERE event_id=@event_id`);
    res.json({ success: true, message: 'Event updated successfully.' });
  } catch (err) { next(err); }
};

// ── DELETE /api/events/:id  ← soft cancel ───────────────────
const deleteEvent = async (req, res, next) => {
  try {
    const eventId = parseInt(req.params.id);
    if (isNaN(eventId)) return res.status(400).json({ success: false, message: 'Invalid event ID.' });

    const pool = getPool();

    const result = await pool.request()
      .input('event_id', sql.Int, eventId)
      .input('user_id',  sql.Int, req.user.user_id)
      .input('is_admin', sql.Bit, req.user.role_name === 'Admin' ? 1 : 0)
      .input('reason',   sql.NVarChar(500), req.body?.reason || null)
      .execute('dbo.CancelEvent');

    res.json({ success: true, message: result.recordset[0]?.message || 'Event cancelled.' });
  } catch (err) {
    if (err.number >= 50000) return res.status(400).json({ success: false, message: err.message });
    next(err);
  }
};

// ── PATCH /api/events/:id/cancel ─────────────────────────────
const cancelEvent = async (req, res, next) => {
  req.body = req.body || {};
  req.body.reason = req.body.reason || 'Cancelled by organizer';
  return deleteEvent(req, res, next);
};

// ── GET /api/events/:id/analytics ───────────────────────────
const getEventAnalytics = async (req, res, next) => {
  try {
    const eventId = parseInt(req.params.id);
    if (isNaN(eventId)) return res.status(400).json({ success: false, message: 'Invalid event ID.' });

    const pool = getPool();

    // Ownership check for organizer
    if (req.user.role_name === 'Organizer') {
      const own = await pool.request()
        .input('event_id', sql.Int, eventId)
        .input('organizer_id', sql.Int, req.user.user_id)
        .query('SELECT 1 FROM events WHERE event_id=@event_id AND organizer_id=@organizer_id');
      if (!own.recordset.length)
        return res.status(403).json({ success: false, message: 'Not your event.' });
    }

    const [summary, daily, reviews] = await Promise.all([
      pool.request().input('event_id', sql.Int, eventId).query(`
        SELECT
          COUNT(*)                                                            AS total_bookings,
          ISNULL(SUM(quantity),0)                                             AS total_tickets,
          ISNULL(SUM(CASE WHEN status='confirmed' THEN total_amount ELSE 0 END),0) AS revenue,
          COUNT(CASE WHEN status='cancelled' THEN 1 END)                     AS cancellations,
          ISNULL(AVG(CAST(total_amount AS FLOAT)),0)                         AS avg_booking_value
        FROM bookings WHERE event_id=@event_id`),

      pool.request().input('event_id', sql.Int, eventId).query(`
        SELECT
          CAST(booked_at AS DATE) AS date,
          COUNT(*)                AS bookings,
          ISNULL(SUM(quantity),0) AS tickets,
          ISNULL(SUM(total_amount),0) AS revenue
        FROM bookings
        WHERE event_id=@event_id AND status='confirmed'
        GROUP BY CAST(booked_at AS DATE)
        ORDER BY date`),

      pool.request().input('event_id', sql.Int, eventId).query(`
        SELECT
          ISNULL(AVG(CAST(rating AS FLOAT)),0) AS avg_rating,
          COUNT(*)                             AS total_reviews,
          COUNT(CASE WHEN rating=5 THEN 1 END) AS five_star,
          COUNT(CASE WHEN rating=4 THEN 1 END) AS four_star,
          COUNT(CASE WHEN rating=3 THEN 1 END) AS three_star,
          COUNT(CASE WHEN rating<=2 THEN 1 END) AS low_star
        FROM reviews WHERE event_id=@event_id AND is_approved=1`),
    ]);

    res.json({ success: true, data: {
      summary:      summary.recordset[0],
      daily_trend:  daily.recordset,
      review_stats: reviews.recordset[0],
    }});
  } catch (err) { next(err); }
};

// ── POST /api/events/:id/sessions ────────────────────────────
const addSession = async (req, res, next) => {
  try {
    const eventId = parseInt(req.params.id);
    const { title, speaker_name, description, start_time, end_time, room } = req.body;

    if (!title?.trim() || !start_time || !end_time)
      return res.status(400).json({ success: false, message: 'title, start_time, end_time are required.' });

    const sStart   = new Date(start_time);
    const sEnd     = new Date(end_time);
    const duration = (sEnd - sStart) / 60000;

    if (duration <= 0)
      return res.status(400).json({ success: false, message: 'End time must be after start time.' });

    if (duration > 30)
      return res.status(400).json({ success: false, message: 'Session duration cannot exceed 30 minutes.' });

    const pool = getPool();

    // Ownership check
    if (req.user.role_name !== 'Admin') {
      const own = await pool.request()
        .input('event_id', sql.Int, eventId)
        .input('organizer_id', sql.Int, req.user.user_id)
        .query('SELECT 1 FROM events WHERE event_id=@event_id AND organizer_id=@organizer_id');
      if (!own.recordset.length)
        return res.status(403).json({ success: false, message: 'Not your event.' });
    }

    const result = await pool.request()
      .input('event_id',    sql.Int,           eventId)
      .input('title',       sql.NVarChar(200),  title.trim())
      .input('speaker',     sql.NVarChar(150),  speaker_name || null)
      .input('description', sql.NVarChar(1000), description  || null)
      .input('start_time',  sql.DateTime2,     sStart)
      .input('end_time',    sql.DateTime2,     sEnd)
      .input('room',        sql.NVarChar(100),  room || null)
      .query(`INSERT INTO event_sessions (event_id, title, speaker_name, description, start_time, end_time, room)
              OUTPUT INSERTED.*
              VALUES (@event_id, @title, @speaker, @description, @start_time, @end_time, @room)`);

    res.status(201).json({ success: true, message: 'Session added.', data: result.recordset[0] });
  } catch (err) {
    if (err.number >= 50000 || err.message?.includes('CHK'))
      return res.status(400).json({ success: false, message: 'Session duration exceeds 30 minutes.' });
    next(err);
  }
};

// ── DELETE /api/events/:id/sessions/:sid ─────────────────────
const deleteSession = async (req, res, next) => {
  try {
    const eventId   = parseInt(req.params.id);
    const sessionId = parseInt(req.params.sid);
    const pool = getPool();

    await pool.request()
      .input('session_id', sql.Int, sessionId)
      .input('event_id',   sql.Int, eventId)
      .query('DELETE FROM event_sessions WHERE session_id=@session_id AND event_id=@event_id');

    res.json({ success: true, message: 'Session deleted.' });
  } catch (err) { next(err); }
};

module.exports = {
  getEvents, getEvent, createEvent, updateEvent, deleteEvent,
  cancelEvent, getEventAnalytics, addSession, deleteSession,
};
