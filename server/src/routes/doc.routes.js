// Two routers:
//   projectDocsRouter → /api/projects/:id/docs      (list, create, search within a project)
//   docsRouter        → /api/docs/:id               (read, edit, delete one doc)
const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validators/common.validator');
const {
  createDocSchema,
  updateDocSchema,
  searchQuerySchema,
} = require('../validators/doc.validator');
const docController = require('../controllers/doc.controller');

// mergeParams: lets this router read :id from the parent path /projects/:id/docs
const projectDocsRouter = express.Router({ mergeParams: true });
projectDocsRouter.use(authenticate, validate({ params: idParamSchema }));

projectDocsRouter.get('/', asyncHandler(docController.listForProject));
projectDocsRouter.post(
  '/',
  requireRole('lead'),
  validate({ body: createDocSchema }),
  asyncHandler(docController.create)
);
projectDocsRouter.get(
  '/search',
  validate({ query: searchQuerySchema }),
  asyncHandler(docController.search)
);

const docsRouter = express.Router();
docsRouter.use(authenticate);

docsRouter.get('/:id', validate({ params: idParamSchema }), asyncHandler(docController.getOne));
docsRouter.patch(
  '/:id',
  requireRole('lead'),
  validate({ params: idParamSchema, body: updateDocSchema }),
  asyncHandler(docController.update)
);
docsRouter.delete(
  '/:id',
  requireRole('lead'),
  validate({ params: idParamSchema }),
  asyncHandler(docController.remove)
);

module.exports = { projectDocsRouter, docsRouter };
