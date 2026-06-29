// ── Global error handler ────────────────────────────────────
const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.originalUrl} — ${err.message}`);
  if (process.env.NODE_ENV === 'development') console.error(err.stack);

  // MSSQL user-thrown errors (THROW 5xxxx)
  if (err.number >= 50000) {
    return res.status(400).json({ success: false, message: err.message });
  }
  if (err.code === 'ELOGIN' || err.code === 'ECONNREFUSED') {
    return res.status(503).json({ success: false, message: 'Database unavailable.' });
  }

  const status  = err.statusCode || err.status || 500;
  const message = err.message || 'Internal server error.';
  res.status(status).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

// ── 404 ──────────────────────────────────────────────────────
const notFound = (req, res) =>
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });

module.exports = { errorHandler, notFound };
