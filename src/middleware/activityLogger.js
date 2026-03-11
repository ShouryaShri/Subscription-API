const pool = require('../models/db');
const logger = require('../utils/logger');

const activityLogger = (req, res, next) => {
  const startTime = Date.now();

  // Capture response after it's sent
  res.on('finish', async () => {
    const duration = Date.now() - startTime;
    const logData = {
      user_id: req.user?.id || null,
      content_id: req.params?.id || null,
      endpoint: req.originalUrl,
      method: req.method,
      status_code: res.statusCode,
      ip_address: req.ip || req.connection?.remoteAddress,
      user_agent: req.headers['user-agent'],
    };

    // Log to Winston
    logger.info('API Request', {
      ...logData,
      duration_ms: duration,
      user_email: req.user?.email,
    });

    // Persist to DB (async, non-blocking)
    try {
      await pool.query(
        `INSERT INTO access_logs (user_id, content_id, endpoint, method, status_code, ip_address, user_agent)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          logData.user_id,
          logData.content_id,
          logData.endpoint,
          logData.method,
          logData.status_code,
          logData.ip_address,
          logData.user_agent,
        ]
      );
    } catch (err) {
      logger.error('Failed to save activity log', { error: err.message });
    }
  });

  next();
};

module.exports = activityLogger;
