// Small schemas reused by many routes.
const { z } = require('zod');

// A MongoDB ObjectId is 24 hex characters. Checking it here gives a clear 400
// instead of letting Mongoose throw a CastError deeper in the code.
const objectId = z.string().regex(/^[a-f\d]{24}$/i, { error: 'Invalid id' });

// For routes like /api/projects/:id
const idParamSchema = z.object({ id: objectId });

module.exports = { objectId, idParamSchema };
