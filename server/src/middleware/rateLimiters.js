// Limits how often a client can hit sensitive or expensive routes.
//   loginLimiter    → password guessing (per IP, failed attempts only)
//   registerLimiter → mass account creation (per IP). Without it, one person could create
//                     many accounts, each with its own AI quota (security review finding).
//   askIpLimiter    → AI questions per IP, shared by all accounts on that IP
//   askLimiter      → AI questions per user
// Counters are kept in memory: fine for one server instance; several instances would
// need a shared store such as Redis (listed under known limitations in the README).
const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// Send 429 through our errorHandler, so it uses the standard JSON error format.
const sendTooMany = (message) => (_req, _res, next) => next(new ApiError(429, message));

// Shared options: the RateLimit header tells the client when it may retry.
const common = { standardHeaders: 'draft-8', legacyHeaders: false };

const loginLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 5, // 5 failed attempts per window per IP
  skipSuccessfulRequests: true, // a correct login does not use up an attempt
  handler: sendTooMany('Too many failed login attempts. Please try again in 15 minutes.'),
});

// Every attempt counts (also failed ones), which also slows down checking which emails
// already have an account (register answers 409 for those).
const registerLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: env.REGISTER_LIMIT_PER_HOUR,
  handler: sendTooMany('Too many sign-ups from this network. Please try again later.'),
});

// Per IP, on top of the per-user limit below, so extra accounts do not mean extra quota.
// Uses the library's default IP key (IPv6 addresses are grouped by /56 subnet).
const askIpLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: env.ASK_IP_LIMIT_PER_MINUTE,
  handler: sendTooMany('Too many questions from this network. Please wait a minute.'),
});

// AI calls cost money/quota: 10 questions per minute per USER, so one person cannot use
// up the whole network's allowance. Runs after authenticate (needs req.user).
const askLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: (req) => `user:${req.user._id}`,
  handler: sendTooMany('Too many questions. Please wait a minute and try again.'),
});

module.exports = { loginLimiter, registerLimiter, askIpLimiter, askLimiter };
