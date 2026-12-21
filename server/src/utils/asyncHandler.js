// Express 4 does not catch errors thrown inside async functions: a rejected promise
// would never reach errorHandler and the request would hang.
// asyncHandler wraps an async controller and forwards any rejection to next(err),
// so every controller can simply `throw` and errorHandler sends the response.
//
// Usage: router.get('/', asyncHandler(async (req, res) => { ... }));
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
