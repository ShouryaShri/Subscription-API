const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../models/db');
const logger = require('../utils/logger');

const BCRYPT_ROUNDS = 12;          // Increased from 10 → 12 (4x harder to brute-force)
const PASSWORD_MIN_LENGTH = 8;     // Increased from 6 → 8

// ─────────────────────────────────────────────────────────────────
// SECURITY: Strip ALL sensitive fields before sending to frontend
// password hash, reset tokens, lock data NEVER leave the server
// ─────────────────────────────────────────────────────────────────
const sanitizeUser = (user) => ({
  id: user.id,
  email: user.email,
  role: user.role,
  is_active_premium:
    user.role === 'premium' &&
    user.subscription_expires_at &&
    new Date(user.subscription_expires_at) > new Date(),
  subscription_expires_at: user.subscription_expires_at,
});

// ─────────────────────────────────────────────────────────────────
// SECURITY: Strong password validation
// ─────────────────────────────────────────────────────────────────
const validatePassword = (password) => {
  const errors = [];
  if (password.length < PASSWORD_MIN_LENGTH)
    errors.push(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`);
  if (!/[A-Z]/.test(password))
    errors.push('Password must contain at least one uppercase letter');
  if (!/[a-z]/.test(password))
    errors.push('Password must contain at least one lowercase letter');
  if (!/[0-9]/.test(password))
    errors.push('Password must contain at least one number');
  return errors;
};

const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// ─────────────────────────────────────────────────────────────────
// POST /api/auth/register
// ─────────────────────────────────────────────────────────────────
const register = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ success: false, error: 'Email and password are required' });

  if (!validateEmail(email))
    return res.status(400).json({ success: false, error: 'Invalid email format' });

  // Enforce strong password policy
  const passwordErrors = validatePassword(password);
  if (passwordErrors.length > 0)
    return res.status(400).json({ success: false, errors: passwordErrors });

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    if (existing.rows.length > 0)
      return res.status(409).json({ success: false, error: 'Email already registered' });

    // SECURITY: 12 rounds instead of 10 — 4x harder to crack
    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const result = await pool.query(
      `INSERT INTO users (email, password, role)
       VALUES ($1, $2, 'free')
       RETURNING id, email, role, created_at`,
      [email.toLowerCase().trim(), hashedPassword]
    );

    const user = result.rows[0];

    // SECURITY: JWT includes issuer + audience claims
    // Tokens from other systems or with tampered claims will be rejected
    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        issuer: 'subscription-api',
        audience: 'subscription-api',
      }
    );

    logger.info('New user registered', { userId: user.id, email: user.email });

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      user: sanitizeUser(user), // SECURITY: password hash never returned
    });
  } catch (err) {
    logger.error('Register error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// ─────────────────────────────────────────────────────────────────
// POST /api/auth/login
// Security: timing-safe comparison, account lockout,
//           rate limiting applied at route level
// ─────────────────────────────────────────────────────────────────
const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ success: false, error: 'Email and password are required' });

  try {
    const result = await pool.query(
      `SELECT id, email, password, role, subscription_expires_at,
              failed_login_attempts, locked_until
       FROM users WHERE email = $1`,
      [email.toLowerCase().trim()]
    );

    const user = result.rows[0];

    // SECURITY: Timing attack prevention
    // If user not found, still run bcrypt.compare against a dummy hash
    // This makes response time identical whether email exists or not
    // Without this, attackers can detect valid emails by measuring response time
    const dummyHash = '$2a$12$dummy.hash.to.prevent.timing.attacks.xxxxxxxxxxx';
    const hashToCompare = user ? user.password : dummyHash;

    // SECURITY: Account lockout — check before password comparison
    if (user && user.locked_until && new Date(user.locked_until) > new Date()) {
      const unlockTime = new Date(user.locked_until).toLocaleTimeString();
      logger.warn('Login attempt on locked account', { email });
      return res.status(423).json({
        success: false,
        error: `Account temporarily locked due to too many failed attempts. Try again after ${unlockTime}.`,
      });
    }

    const isValid = await bcrypt.compare(password, hashToCompare);

    if (!user || !isValid) {
      // SECURITY: Increment failed attempts + lock after 5 failures
      if (user) {
        const newAttempts = (user.failed_login_attempts || 0) + 1;
        const lockUntil = newAttempts >= 5
          ? new Date(Date.now() + 15 * 60 * 1000) // Lock for 15 minutes
          : null;

        await pool.query(
          'UPDATE users SET failed_login_attempts = $1, locked_until = $2 WHERE id = $3',
          [newAttempts, lockUntil, user.id]
        );

        if (newAttempts >= 5)
          logger.warn('Account locked after 5 failed attempts', { userId: user.id });
      }

      // SECURITY: Same error for wrong email OR wrong password
      // Never reveal which one is wrong — prevents user enumeration
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    // Reset failed attempts on successful login
    await pool.query(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login = NOW() WHERE id = $1',
      [user.id]
    );

    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        issuer: 'subscription-api',
        audience: 'subscription-api',
      }
    );

    logger.info('User logged in', { userId: user.id, email: user.email });

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: sanitizeUser(user), // SECURITY: password hash never returned
    });
  } catch (err) {
    logger.error('Login error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// ─────────────────────────────────────────────────────────────────
// GET /api/auth/me
// ─────────────────────────────────────────────────────────────────
const getMe = async (req, res) => {
  res.json({
    success: true,
    user: sanitizeUser(req.user), // SECURITY: sanitized — no password hash
  });
};

// ─────────────────────────────────────────────────────────────────
// POST /api/auth/change-password
// Security: requires current password before allowing change,
//           re-hashes with bcrypt rounds 12,
//           resets lockout status
// ─────────────────────────────────────────────────────────────────
const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword)
    return res.status(400).json({ success: false, error: 'Current and new password are required' });

  const passwordErrors = validatePassword(newPassword);
  if (passwordErrors.length > 0)
    return res.status(400).json({ success: false, errors: passwordErrors });

  if (currentPassword === newPassword)
    return res.status(400).json({ success: false, error: 'New password must be different from current password' });

  try {
    // Fetch current hashed password from DB
    const result = await pool.query('SELECT password FROM users WHERE id = $1', [req.user.id]);
    const isValid = await bcrypt.compare(currentPassword, result.rows[0].password);

    if (!isValid)
      return res.status(401).json({ success: false, error: 'Current password is incorrect' });

    const newHashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    await pool.query(
      `UPDATE users SET password = $1, failed_login_attempts = 0,
       locked_until = NULL, updated_at = NOW() WHERE id = $2`,
      [newHashedPassword, req.user.id]
    );

    logger.info('Password changed', { userId: req.user.id });
    res.json({ success: true, message: 'Password changed successfully' });
  } catch (err) {
    logger.error('Change password error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

module.exports = { register, login, getMe, changePassword };
