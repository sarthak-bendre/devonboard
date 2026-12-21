// Limits how often a client (by IP address) can hit sensitive routes.
// The login limiter slows down password guessing; an AI limiter is added in Phase 5.
const { rateLimit } = require('express-rate-limit');
const ApiError = require('../utils/ApiError');

// Send 429 through our errorHandler, so it uses the standard JSON error format.
const sendTooMany = (message) => (_req, _res, next) => next(new ApiError(429, message));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 5, // 5 failed attempts per window per IP
  skipSuccessfulRequests: true, // a correct login does not use up an attempt
  standardHeaders: 'draft-8', // RateLimit header tells the client when to retry
  legacyHeaders: false,
  handler: sendTooMany('Too many failed login attempts. Please try again in 15 minutes.'),
});

module.exports = { loginLimiter };
