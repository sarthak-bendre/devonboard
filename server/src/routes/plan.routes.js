// projectPlansRouter → /api/projects/:id/plans   (list, create)
// plansRouter        → /api/plans/:id            (read, edit, delete, assign, list assignments)
const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validators/common.validator');
const {
  createPlanSchema,
  updatePlanSchema,
  assignSchema,
} = require('../validators/plan.validator');
const planController = require('../controllers/plan.controller');

const projectPlansRouter = express.Router({ mergeParams: true });
projectPlansRouter.use(authenticate, validate({ params: idParamSchema }));

projectPlansRouter.get('/', asyncHandler(planController.listForProject));
projectPlansRouter.post(
  '/',
  requireRole('lead'),
  validate({ body: createPlanSchema }),
  asyncHandler(planController.create)
);

const plansRouter = express.Router();
plansRouter.use(authenticate);

plansRouter.get('/:id', validate({ params: idParamSchema }), asyncHandler(planController.getOne));
plansRouter.patch(
  '/:id',
  requireRole('lead'),
  validate({ params: idParamSchema, body: updatePlanSchema }),
  asyncHandler(planController.update)
);
plansRouter.delete(
  '/:id',
  requireRole('lead'),
  validate({ params: idParamSchema }),
  asyncHandler(planController.remove)
);
plansRouter.post(
  '/:id/assign',
  requireRole('lead'),
  validate({ params: idParamSchema, body: assignSchema }),
  asyncHandler(planController.assign)
);
plansRouter.get(
  '/:id/assignments',
  requireRole('lead'),
  validate({ params: idParamSchema }),
  asyncHandler(planController.listAssignments)
);

module.exports = { projectPlansRouter, plansRouter };
