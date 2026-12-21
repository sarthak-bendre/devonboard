// /api/auth/*: each route is a chain: [rate limit] → validate → controller.
const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimiters');
const { registerSchema, loginSchema } = require('../validators/auth.validator');
const authController = require('../controllers/auth.controller');

const router = express.Router();

router.post('/register', validate({ body: registerSchema }), asyncHandler(authController.register));

// Rate limit runs before validation, so even malformed attempts count toward the limit.
router.post(
  '/login',
  loginLimiter,
  validate({ body: loginSchema }),
  asyncHandler(authController.login)
);

router.get('/me', authenticate, authController.me);

module.exports = router;
