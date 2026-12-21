// Validates the request with Zod schemas before it reaches the controller.
//
// Usage in a route:
//   router.post('/register', validate({ body: registerSchema }), controller.register);
//   router.get('/:id', validate({ params: idParamSchema }), controller.getOne);
//
// On failure → 400 { success: false, message: 'Validation failed', errors: [{ field, message }] }
// On success → req.body / req.params / req.query are REPLACED by the parsed data, so the
// controller gets trimmed/lowercased values and unknown fields (like "role") are removed.
const ApiError = require('../utils/ApiError');

const LOCATIONS = ['params', 'query', 'body'];

const validate = (schemas) => (req, _res, next) => {
  for (const location of LOCATIONS) {
    const schema = schemas[location];
    if (!schema) continue;

    const result = schema.safeParse(req[location] ?? {});

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || location,
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', errors));
    }

    req[location] = result.data;
  }

  next();
};

module.exports = validate;
