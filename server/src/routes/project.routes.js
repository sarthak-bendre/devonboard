// /api/projects/*
// requireRole('lead') on write routes is a first, cheap check; the service then checks
// that this lead actually OWNS the project (a lead cannot edit another lead's project).
const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validators/common.validator');
const { createProjectSchema, updateProjectSchema } = require('../validators/project.validator');
const projectController = require('../controllers/project.controller');

const router = express.Router();

router.use(authenticate); // every project route needs a logged-in user

router.get('/', asyncHandler(projectController.list));

router.post(
  '/',
  requireRole('lead'),
  validate({ body: createProjectSchema }),
  asyncHandler(projectController.create)
);

router.get('/:id', validate({ params: idParamSchema }), asyncHandler(projectController.getOne));

router.patch(
  '/:id',
  requireRole('lead'),
  validate({ params: idParamSchema, body: updateProjectSchema }),
  asyncHandler(projectController.update)
);

router.delete(
  '/:id',
  requireRole('lead'),
  validate({ params: idParamSchema }),
  asyncHandler(projectController.remove)
);

router.post(
  '/:id/invite/regenerate',
  requireRole('lead'),
  validate({ params: idParamSchema }),
  asyncHandler(projectController.regenerateInvite)
);

module.exports = router;
