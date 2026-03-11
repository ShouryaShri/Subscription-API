const { v4: uuidv4 } = require('uuid');
const pool = require('../models/db');
const logger = require('../utils/logger');

const PREMIUM_PRICE = parseFloat(process.env.PREMIUM_PRICE || '9.99');
const DURATION_DAYS = parseInt(process.env.SUBSCRIPTION_DURATION_DAYS || '30');

// POST /api/subscriptions/upgrade
const upgradeSubscription = async (req, res) => {
  const { payment_method = 'card', card_last4 = '4242' } = req.body;
  const userId = req.user.id;

  // Validate inputs
  if (!['card', 'paypal', 'crypto'].includes(payment_method)) {
    return res.status(400).json({ success: false, error: 'Invalid payment method. Use: card, paypal, crypto' });
  }

  try {
    // Check for existing active premium
    const userResult = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    const user = userResult.rows[0];

    const isAlreadyPremium =
      user.role === 'premium' && user.subscription_expires_at && new Date(user.subscription_expires_at) > new Date();

    if (isAlreadyPremium) {
      return res.status(400).json({
        success: false,
        error: 'You already have an active Premium subscription',
        expires_at: user.subscription_expires_at,
      });
    }

    // Simulate payment processing
    const transactionId = `txn_${uuidv4().replace(/-/g, '').substring(0, 20)}`;
    const paymentSuccess = await simulatePayment(payment_method, PREMIUM_PRICE);

    if (!paymentSuccess) {
      return res.status(402).json({ success: false, error: 'Payment failed. Please try again.' });
    }

    // Calculate subscription window
    const startedAt = new Date();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + DURATION_DAYS);

    // Update user role
    await pool.query(
      `UPDATE users SET role = 'premium', subscription_expires_at = $1, updated_at = NOW() WHERE id = $2`,
      [expiresAt, userId]
    );

    // Record in subscription history
    await pool.query(
      `INSERT INTO subscription_history (user_id, plan, amount, payment_method, transaction_id, started_at, expires_at)
       VALUES ($1, 'premium', $2, $3, $4, $5, $6)`,
      [userId, PREMIUM_PRICE, payment_method, transactionId, startedAt, expiresAt]
    );

    logger.info('Subscription upgraded', { userId, transactionId, expiresAt });

    res.status(201).json({
      success: true,
      message: 'Successfully upgraded to Premium!',
      subscription: {
        plan: 'premium',
        amount_charged: PREMIUM_PRICE,
        payment_method,
        transaction_id: transactionId,
        started_at: startedAt,
        expires_at: expiresAt,
        duration_days: DURATION_DAYS,
      },
    });
  } catch (err) {
    logger.error('Subscription upgrade error', { error: err.message, userId });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// GET /api/subscriptions/status
const getSubscriptionStatus = async (req, res) => {
  const userId = req.user.id;

  try {
    const userResult = await pool.query(
      'SELECT role, subscription_expires_at FROM users WHERE id = $1',
      [userId]
    );

    const user = userResult.rows[0];
    const isActivePremium =
      user.role === 'premium' && user.subscription_expires_at && new Date(user.subscription_expires_at) > new Date();

    const historyResult = await pool.query(
      'SELECT plan, amount, payment_method, transaction_id, started_at, expires_at FROM subscription_history WHERE user_id = $1 ORDER BY started_at DESC',
      [userId]
    );

    res.json({
      success: true,
      status: {
        current_plan: user.role,
        is_active_premium: isActivePremium,
        subscription_expires_at: user.subscription_expires_at,
        days_remaining: isActivePremium
          ? Math.ceil((new Date(user.subscription_expires_at) - new Date()) / (1000 * 60 * 60 * 24))
          : 0,
      },
      history: historyResult.rows,
    });
  } catch (err) {
    logger.error('Get subscription status error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// GET /api/subscriptions/plans
const getPlans = (req, res) => {
  res.json({
    success: true,
    plans: [
      {
        id: 'free',
        name: 'Free',
        price: 0,
        features: ['Access to free content', 'Community highlights', 'Basic tutorials'],
        limitations: ['No premium articles', 'No research reports', 'No deep-dive tutorials'],
      },
      {
        id: 'premium',
        name: 'Premium',
        price: PREMIUM_PRICE,
        billing: 'monthly',
        duration_days: DURATION_DAYS,
        features: [
          'All free content',
          'Premium articles & tutorials',
          'Exclusive research reports',
          'Priority support',
          `${DURATION_DAYS}-day access`,
        ],
      },
    ],
  });
};

// Simulate payment (replace with real Stripe/PayPal in production)
const simulatePayment = async (method, amount) => {
  await new Promise((r) => setTimeout(r, 300)); // Simulate network delay
  return true; // Always succeeds in simulation
};

module.exports = { upgradeSubscription, getSubscriptionStatus, getPlans };
