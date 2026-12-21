// GET /api/health: a quick "is the API alive?" check, used by us, by tests and later
// by Render to know the service is up. It also reports the MongoDB connection state.
const mongoose = require('mongoose');

function getHealth(_req, res) {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      database: mongoose.STATES[mongoose.connection.readyState] || 'unknown',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}

module.exports = { getHealth };
