const jwt = require('jsonwebtoken');
const pool = require('../models/db');

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Unauthorized: No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // SECURITY: Validate issuer + audience claims in addition to signature
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'subscription-api',
      audience: 'subscription-api',
    });

    // SECURITY: Always re-fetch user from DB — never trust token payload for role
    // This means if a user is locked or role changes, it takes effect immediately
    const result = await pool.query(
      `SELECT id, email, role, subscription_expires_at,
              failed_login_attempts, locked_until
       FROM users WHERE id = $1`,
      [decoded.userId]
    );

    if (result.rows.length === 0)
      return res.status(401).json({ success: false, error: 'Unauthorized: User not found' });

    const user = result.rows[0];

    // SECURITY: Reject requests from locked accounts even with valid token
    if (user.locked_until && new Date(user.locked_until) > new Date())
      return res.status(423).json({ success: false, error: 'Account is temporarily locked' });

    req.user = user;
    next();
  } catch (err) {
    // SECURITY: Distinguish expired vs invalid tokens
    // Expired = user needs to log in again
    // Invalid = possible tampering attempt
    if (err.name === 'TokenExpiredError')
      return res.status(401).json({ success: false, error: 'Session expired. Please log in again.' });

    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid token' });
  }
};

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
