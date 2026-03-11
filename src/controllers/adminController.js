const pool = require('../models/db');
const logger = require('../utils/logger');

// GET /api/admin/logs — view access logs
const getAccessLogs = async (req, res) => {
  const { limit = 50, offset = 0, user_id, status_code } = req.query;

  try {
    let query = `
      SELECT al.id, al.endpoint, al.method, al.status_code, al.ip_address,
             al.accessed_at, u.email as user_email, c.title as content_title
      FROM access_logs al
      LEFT JOIN users u ON al.user_id = u.id
      LEFT JOIN content c ON al.content_id = c.id
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 1;

    if (user_id) {
      query += ` AND al.user_id = $${paramCount++}`;
      params.push(user_id);
    }

    if (status_code) {
      query += ` AND al.status_code = $${paramCount++}`;
      params.push(parseInt(status_code));
    }

    query += ` ORDER BY al.accessed_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await pool.query(query, params);
    const countResult = await pool.query('SELECT COUNT(*) FROM access_logs');

    res.json({
      success: true,
      total: parseInt(countResult.rows[0].count),
      limit: parseInt(limit),
      offset: parseInt(offset),
      logs: result.rows,
    });
  } catch (err) {
    logger.error('Get access logs error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// GET /api/admin/reports/usage — monthly usage CSV
const getMonthlyUsageReport = async (req, res) => {
  const { month, year } = req.query;
  const targetMonth = month || new Date().getMonth() + 1;
  const targetYear = year || new Date().getFullYear();

  try {
    const result = await pool.query(`
      SELECT
        DATE_TRUNC('day', al.accessed_at) AS date,
        COUNT(*) AS total_requests,
        COUNT(DISTINCT al.user_id) AS unique_users,
        SUM(CASE WHEN c.is_premium = true THEN 1 ELSE 0 END) AS premium_content_accesses,
        SUM(CASE WHEN al.status_code >= 400 THEN 1 ELSE 0 END) AS errors
      FROM access_logs al
      LEFT JOIN content c ON al.content_id = c.id
      WHERE EXTRACT(MONTH FROM al.accessed_at) = $1
        AND EXTRACT(YEAR FROM al.accessed_at) = $2
      GROUP BY DATE_TRUNC('day', al.accessed_at)
      ORDER BY date ASC
    `, [targetMonth, targetYear]);

    // Format as CSV
    const csvHeader = 'date,total_requests,unique_users,premium_content_accesses,errors\n';
    const csvRows = result.rows.map(row =>
      `${row.date.toISOString().split('T')[0]},${row.total_requests},${row.unique_users},${row.premium_content_accesses},${row.errors}`
    ).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=usage_${targetYear}_${targetMonth}.csv`);
    res.send(csvHeader + csvRows);
  } catch (err) {
    logger.error('Monthly report error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// GET /api/admin/users — list all users
const getAllUsers = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, email, role, subscription_expires_at, created_at,
        CASE WHEN role = 'premium' AND subscription_expires_at > NOW() THEN true ELSE false END AS is_active_premium
      FROM users ORDER BY created_at DESC
    `);

    res.json({ success: true, count: result.rows.length, users: result.rows });
  } catch (err) {
    logger.error('Get all users error', { error: err.message });
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

module.exports = { getAccessLogs, getMonthlyUsageReport, getAllUsers };
