// POST /api/projects/:id/ask
// Chain: authenticate (401) → valid id (400) → rate limit per user (429)
//        → valid question (400) → service checks membership (403) and answers.
const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const authenticate = require('../middleware/auth');
const validate = require('../middleware/validate');
const { askLimiter } = require('../middleware/rateLimiters');
const { idParamSchema } = require('../validators/common.validator');
const { askSchema } = require('../validators/ai.validator');
const aiController = require('../controllers/ai.controller');

const router = express.Router({ mergeParams: true });

router.post(
  '/',
  authenticate,
  validate({ params: idParamSchema }),
  askLimiter,
  validate({ body: askSchema }),
  asyncHandler(aiController.ask)
);

module.exports = router;
