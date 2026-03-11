const jwt = require('jsonwebtoken');
const pool = require('../models/db');

// Verify JWT token
const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: No token provided',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const result = await pool.query('SELECT id, email, role, subscription_expires_at FROM users WHERE id = $1', [decoded.userId]);

    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, error: 'Unauthorized: User not found' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid or expired token' });
  }
};

// Require active Premium subscription
const requirePremium = (req, res, next) => {
  const user = req.user;

  const hasActivePremium =
    user.role === 'premium' &&
    user.subscription_expires_at &&
    new Date(user.subscription_expires_at) > new Date();

  if (!hasActivePremium) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Active Premium subscription required',
      upgrade_url: '/api/subscriptions/upgrade',
    });
  }

  next();
};

module.exports = { authenticate, requirePremium };
