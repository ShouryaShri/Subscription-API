const express = require('express');
const router = express.Router();
const { getAllContent, getFreeContent, getPremiumContent, getContentById } = require('../controllers/contentController');
const { authenticate, requirePremium } = require('../middleware/auth');

// Public route — shows all content (premium body truncated)
router.get('/', authenticate, getAllContent);

// Free content — requires auth only
router.get('/free', authenticate, getFreeContent);

// Premium content list — requires auth + active premium
router.get('/premium', authenticate, requirePremium, getPremiumContent);

// Single content item — checks premium inside controller
router.get('/:id', authenticate, getContentById);

module.exports = router;
