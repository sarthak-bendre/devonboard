const analyticsService = require('../services/analytics.service');

async function projectDashboard(req, res) {
  const dashboard = await analyticsService.getDashboard(req.user, req.params.id);
  res.json({ success: true, data: dashboard });
}

module.exports = { projectDashboard };
