const express = require('express');
const router = express.Router();
const { upgradeSubscription, getSubscriptionStatus, getPlans } = require('../controllers/subscriptionController');
const { authenticate } = require('../middleware/auth');

router.get('/plans', getPlans);
router.get('/status', authenticate, getSubscriptionStatus);
router.post('/upgrade', authenticate, upgradeSubscription);

module.exports = router;
