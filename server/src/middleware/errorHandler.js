// The last two middlewares in app.js.
// notFound: runs when no route matched → creates a 404 ApiError.
// errorHandler: receives every error (from next(err), asyncHandler, or Express itself)
// and sends ONE consistent JSON shape: { success: false, message, errors? }.
const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// Converts known library errors into ApiErrors with the right status code.
function normalizeError(err) {
  if (err instanceof ApiError) return err;

  // Body is not valid JSON (thrown by express.json()).
  if (err.type === 'entity.parse.failed') {
    return ApiError.badRequest('Malformed JSON in request body');
  }

  // Body larger than the express.json() limit.
  if (err.type === 'entity.too.large') {
    return new ApiError(413, 'Request body is too large');
  }

  // e.g. GET /api/projects/abc → "abc" is not a valid ObjectId.
  if (err instanceof mongoose.Error.CastError) {
    return ApiError.badRequest(`Invalid value for ${err.path}`);
  }

  // A Mongoose schema rule failed (required, enum, minlength...).
  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return ApiError.badRequest('Validation failed', errors);
  }

  // Two requests changed the same document at once (optimisticConcurrency).
  if (err instanceof mongoose.Error.VersionError) {
    return ApiError.conflict('This item was changed by another request. Refresh and try again.');
  }

  // Unique index violated (e.g. email already registered).
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'Value';
    return ApiError.conflict(`${field} already exists`);
  }

  // Anything else is a bug or an outage: hide the details from the client.
  return new ApiError(500, 'Something went wrong. Please try again later.');
}

// Express recognises an error handler by its 4 arguments, so `next` must stay.
function errorHandler(err, req, res, next) {
  // If a response was already partly sent, let Express close the connection.
  if (res.headersSent) return next(err);

  const apiError = normalizeError(err);

  // Log unexpected errors with the stack trace, so they can be debugged on the server.
  if (apiError.statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error(err);
  }

  const body = { success: false, message: apiError.message };
  if (apiError.errors) body.errors = apiError.errors;

  res.status(apiError.statusCode).json(body);
}

module.exports = { notFound, errorHandler };
