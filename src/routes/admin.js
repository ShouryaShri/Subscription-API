const express = require('express');
const router = express.Router();
const { getAccessLogs, getMonthlyUsageReport, getAllUsers } = require('../controllers/adminController');
const { authenticate } = require('../middleware/auth');

// NOTE: In production, add an isAdmin middleware here
router.get('/logs', authenticate, getAccessLogs);
router.get('/reports/usage', authenticate, getMonthlyUsageReport);
router.get('/users', authenticate, getAllUsers);

module.exports = router;
