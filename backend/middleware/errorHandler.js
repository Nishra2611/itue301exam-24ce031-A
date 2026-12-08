// 404 for unknown routes
function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl.split('?')[0]}` });
}

// Global handler: maps DB errors to meaningful JSON, never leaks stack traces
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError' && err.errors) {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: 'Validation failed', errors });
  }
  if (err.code === 11000) {
    // real MongoDB gives keyPattern/keyValue; fall back to parsing the message ("index: email_1 ...")
    let field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    if (!field) {
      const m = /index:\s*([A-Za-z0-9_]+?)_\d/.exec(err.message || '') || /dup key: \{ (\w+):/.exec(err.message || '');
      field = m ? m[1] : (/email/i.test(err.message || '') ? 'email' : 'field');
    }
    const message = field === 'email' ? 'Email is already registered' : `Duplicate value for ${field}`;
    return res.status(409).json({ success: false, message });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: `Invalid ${err.path}: ${err.value}` });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Malformed JSON body' });
  }
  const status = err.statusCode || 500;
  if (status >= 500) console.error('[ERROR]', err);
  res.status(status).json({ success: false, message: status >= 500 && !err.isOperational ? 'Internal server error' : err.message });
}
module.exports = { notFound, errorHandler };
