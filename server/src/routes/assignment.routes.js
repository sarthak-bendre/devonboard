// /api/assignments/*
const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validators/common.validator');
const { blockSchema, stepParamsSchema } = require('../validators/plan.validator');
const assignmentController = require('../controllers/assignment.controller');

const router = express.Router();
router.use(authenticate);

// Must be declared before '/:id', otherwise "me" would be treated as an id.
router.get('/me', requireRole('developer'), asyncHandler(assignmentController.listMine));

router.get('/:id', validate({ params: idParamSchema }), asyncHandler(assignmentController.getOne));

router.patch(
  '/:id/steps/:stepId/complete',
  requireRole('developer'),
  validate({ params: stepParamsSchema }),
  asyncHandler(assignmentController.complete)
);
router.patch(
  '/:id/steps/:stepId/block',
  requireRole('developer'),
  validate({ params: stepParamsSchema, body: blockSchema }),
  asyncHandler(assignmentController.block)
);
router.patch(
  '/:id/steps/:stepId/unblock',
  requireRole('lead'),
  validate({ params: stepParamsSchema }),
  asyncHandler(assignmentController.unblock)
);

module.exports = router;
