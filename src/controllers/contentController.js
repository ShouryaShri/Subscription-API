const pool = require('../models/db');
const logger = require('../utils/logger');

// GET /api/content — all content (free users see limited data for premium)
const getAllContent = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, title, category, is_premium,
        CASE WHEN is_premium = true THEN LEFT(body, 100) || '...' ELSE body END AS body,
        created_at
      FROM content
      ORDER BY created_at DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      content: result.rows.map(item => ({
        ...item,
        locked: item.is_premium,
        preview_only: item.is_premium,
      })),
    });
  } catch (err) {
    logger.error('Get all content error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// GET /api/content/free — free content only
const getFreeContent = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, title, body, category, created_at FROM content WHERE is_premium = false ORDER BY created_at DESC'
    );

    res.json({ success: true, count: result.rows.length, content: result.rows });
  } catch (err) {
    logger.error('Get free content error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// GET /api/content/premium — premium content (requires auth + premium middleware)
const getPremiumContent = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, title, body, category, created_at FROM content WHERE is_premium = true ORDER BY created_at DESC'
    );

    logger.info('Premium content accessed', { userId: req.user.id, contentCount: result.rows.length });

    res.json({ success: true, count: result.rows.length, content: result.rows });
  } catch (err) {
    logger.error('Get premium content error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// GET /api/content/:id — single content item
const getContentById = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('SELECT * FROM content WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Content not found' });
    }

    const item = result.rows[0];

    // Block premium content for non-premium users
    if (item.is_premium) {
      const user = req.user;
      const isActivePremium =
        user?.role === 'premium' && user?.subscription_expires_at && new Date(user.subscription_expires_at) > new Date();

      if (!isActivePremium) {
        return res.status(403).json({
          success: false,
          error: 'This is premium content. Upgrade to access.',
          upgrade_url: '/api/subscriptions/upgrade',
          preview: item.body.substring(0, 150) + '...',
        });
      }

      logger.info('Premium content item accessed', { userId: user.id, contentId: id });
    }

    res.json({ success: true, content: item });
  } catch (err) {
    logger.error('Get content by ID error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

module.exports = { getAllContent, getFreeContent, getPremiumContent, getContentById };
