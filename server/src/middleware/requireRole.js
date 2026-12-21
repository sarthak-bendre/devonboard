// Layer 2 of authorization: "is your role allowed on this route?"
// Must come after `authenticate`. Wrong role → 403 (logged in, but not allowed).
//
// Usage: router.post('/', authenticate, requireRole('lead'), controller.create);
const ApiError = require('../utils/ApiError');

const requireRole =
  (...allowedRoles) =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden(`This action requires role: ${allowedRoles.join(' or ')}`));
    }
    next();
  };

module.exports = requireRole;
