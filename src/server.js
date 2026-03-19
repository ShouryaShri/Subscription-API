require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const activityLogger = require('./middleware/activityLogger');
const logger = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 3000;

// SECURITY: helmet sets 11 protective HTTP headers automatically
// Protects against XSS, clickjacking, MIME sniffing, and more
app.use(helmet());

// SECURITY: Remove X-Powered-By header — don't reveal tech stack to attackers
app.disable('x-powered-by');

// SECURITY: Global rate limiter — fallback protection across all routes
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { success: false, error: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(globalLimiter);

// SECURITY: Limit request body size to 10kb — prevents DoS via huge payloads
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(activityLogger);

// ── Routes ────────────────────────────────────────────────────────
app.use('/api/auth', require('./routes/auth'));
app.use('/api/content', require('./routes/content'));
app.use('/api/subscriptions', require('./routes/subscriptions'));
app.use('/api/admin', require('./routes/admin'));

// ── Health Check ──────────────────────────────────────────────────
// SECURITY: Never expose env, config, or internal state here
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── 404 Handler ───────────────────────────────────────────────────
// SECURITY: Don't reveal route structure in error messages
app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// ── Global Error Handler ──────────────────────────────────────────
// SECURITY: Never expose stack traces or error details to client
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ success: false, error: 'Internal server error' });
});

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
