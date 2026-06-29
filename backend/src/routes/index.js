const express = require('express');
const router  = express.Router();
const multer  = require('multer');
const path    = require('path');
const { v4: uuidv4 } = require('uuid');

const { authenticate, authorize } = require('../middleware/auth');
const auth    = require('../controllers/authController');
const events  = require('../controllers/eventController');
const bookings = require('../controllers/bookingController');
const admin   = require('../controllers/adminController');

// ── File Upload Config ────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../../uploads')),
  filename:    (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

// ════════════════════════════════════════════════════════════
// AUTH
// ════════════════════════════════════════════════════════════
router.post('/auth/register',         auth.register);
router.post('/auth/login',            auth.login);
router.get ('/auth/me',               authenticate, auth.getMe);
router.put ('/auth/profile',          authenticate, upload.single('avatar'), auth.updateProfile);
router.put ('/auth/change-password',  authenticate, auth.changePassword);

// ════════════════════════════════════════════════════════════
// CATEGORIES & VENUES (public)
// ════════════════════════════════════════════════════════════
router.get('/categories', async (req, res, next) => {
  try {
    const { getPool, sql } = require('../config/database');
    const pool   = getPool();
    const result = await pool.request().query('SELECT * FROM event_categories ORDER BY name');
    res.json({ success: true, data: result.recordset });
  } catch (err) { next(err); }
});

router.get('/venues', async (req, res, next) => {
  try {
    const { getPool, sql } = require('../config/database');
    const { city } = req.query;
    const pool = getPool();
    const r    = pool.request();
    let   q    = 'SELECT * FROM venues';
    if (city?.trim()) { r.input('city', sql.NVarChar(100), city.trim()); q += ' WHERE city LIKE \'%\' + @city + \'%\''; }
    q += ' ORDER BY name';
    const result = await r.query(q);
    res.json({ success: true, data: result.recordset });
  } catch (err) { next(err); }
});

// ════════════════════════════════════════════════════════════
// EVENTS
// ════════════════════════════════════════════════════════════
router.get ('/events',                                events.getEvents);
router.get ('/events/:id',                            events.getEvent);
router.post('/events',           authenticate, authorize('Admin','Organizer'),
                                 upload.single('banner'), events.createEvent);
router.put ('/events/:id',       authenticate, authorize('Admin','Organizer'),
                                 upload.single('banner'), events.updateEvent);
router.patch('/events/:id/cancel', authenticate, authorize('Admin','Organizer'), events.cancelEvent);
router.delete('/events/:id',     authenticate, authorize('Admin','Organizer'), events.deleteEvent);
router.get ('/events/:id/analytics', authenticate, authorize('Admin','Organizer'), events.getEventAnalytics);

// Sessions
router.post  ('/events/:id/sessions',      authenticate, authorize('Admin','Organizer'), events.addSession);
router.delete('/events/:id/sessions/:sid', authenticate, authorize('Admin','Organizer'), events.deleteSession);

// Reviews
router.get ('/reviews/:event_id',  admin.getEventReviews);
router.post('/reviews',            authenticate, admin.createReview);
router.patch('/reviews/:id/moderate', authenticate, authorize('Admin'), admin.moderateReview);

// ════════════════════════════════════════════════════════════
// BOOKINGS
// ════════════════════════════════════════════════════════════
router.post  ('/bookings',            authenticate, bookings.createBooking);
router.get   ('/bookings/my',         authenticate, bookings.getMyBookings);
router.get   ('/bookings/admin/all',  authenticate, authorize('Admin','Organizer'), bookings.getAllBookings);
router.get   ('/bookings/:id',        authenticate, bookings.getBooking);
router.delete('/bookings/:id',        authenticate, bookings.cancelBooking);

// ════════════════════════════════════════════════════════════
// NOTIFICATIONS
// ════════════════════════════════════════════════════════════
router.get  ('/notifications',              authenticate, admin.getNotifications);
router.patch('/notifications/read-all',     authenticate, admin.markAllNotificationsRead);   // FIXED: separate route
router.patch('/notifications/:id/read',     authenticate, admin.markNotificationRead);

// ════════════════════════════════════════════════════════════
// REPORTS
// ════════════════════════════════════════════════════════════
router.get('/reports/revenue',        authenticate, authorize('Admin','Organizer'), admin.getRevenueReport);
router.get('/reports/export/excel',   authenticate, authorize('Admin','Organizer'), admin.exportRevenueExcel);
router.get('/reports/export/pdf',     authenticate, authorize('Admin','Organizer'), admin.exportRevenuePDF);

// ════════════════════════════════════════════════════════════
// DASHBOARD
// ════════════════════════════════════════════════════════════
router.get('/dashboard/admin',     authenticate, authorize('Admin'), admin.getDashboard);
router.get('/dashboard/organizer', authenticate, authorize('Admin','Organizer'), admin.getOrganizerDashboard);

// ════════════════════════════════════════════════════════════
// ADMIN — USER MANAGEMENT
// ════════════════════════════════════════════════════════════
router.get  ('/admin/users',          authenticate, authorize('Admin'), admin.getAllUsers);
router.patch('/admin/users/:id/toggle', authenticate, authorize('Admin'), admin.toggleUserStatus);

// ════════════════════════════════════════════════════════════
// GLOBAL SEARCH
// ════════════════════════════════════════════════════════════
router.get('/search', authenticate, admin.globalSearch);

module.exports = router;
