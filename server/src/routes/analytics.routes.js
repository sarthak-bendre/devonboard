// GET /api/analytics/projects/:id: the lead's dashboard (project owner only).
const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validators/common.validator');
const analyticsController = require('../controllers/analytics.controller');

const router = express.Router();

router.get(
  '/projects/:id',
  authenticate,
  requireRole('lead'),
  validate({ params: idParamSchema }),
  asyncHandler(analyticsController.projectDashboard)
);

module.exports = router;
