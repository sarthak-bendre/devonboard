// Request shapes for plans and assignments.
//
// How dependencies are sent: a new plan's steps have no ids yet, so the client says
// "step 2 depends on step 0" using POSITIONS in the steps array: dependsOn: [0].
// The server turns positions into step _ids. When editing, existing steps are sent
// with their _id so their identity (and developers' progress on them) is kept.
const { z } = require('zod');
const { objectId } = require('./common.validator');
const { STEP_TYPES } = require('../models/Plan');

const MAX_STEPS = 50;

const stepSchema = z.object({
  _id: objectId.optional(),
  title: z
    .string({ error: 'Step title is required' })
    .trim()
    .min(2, { error: 'Step title must be at least 2 characters' })
    .max(150),
  description: z.string().trim().max(2000).optional(),
  type: z.enum(STEP_TYPES, { error: 'Type must be setup, reading or task' }),
  estimatedMinutes: z.number().int().min(0).max(10000).optional(),
  dependsOn: z
    .array(z.number().int().min(0), { error: 'dependsOn must be a list of step positions' })
    .max(MAX_STEPS - 1)
    .optional(),
  docRefs: z.array(objectId).max(10).optional(),
});

const title = z
  .string({ error: 'Title is required' })
  .trim()
  .min(2, { error: 'Title must be at least 2 characters' })
  .max(150);

const createPlanSchema = z.object({
  title,
  description: z.string().trim().max(2000).optional(),
  steps: z
    .array(stepSchema)
    .min(1, { error: 'A plan needs at least one step' })
    .max(MAX_STEPS, { error: `A plan can have at most ${MAX_STEPS} steps` }),
});

const updatePlanSchema = createPlanSchema.partial().refine((data) => Object.keys(data).length > 0, {
  error: 'Provide at least one field to update',
});

const assignSchema = z.object({ developerId: objectId });

const blockSchema = z.object({
  note: z
    .string({ error: 'A note explaining the blocker is required' })
    .trim()
    .min(3, { error: 'Note must be at least 3 characters' })
    .max(500, { error: 'Note must be 500 characters or fewer' }),
});

// /api/assignments/:id/steps/:stepId/...
const stepParamsSchema = z.object({ id: objectId, stepId: objectId });

module.exports = {
  createPlanSchema,
  updatePlanSchema,
  assignSchema,
  blockSchema,
  stepParamsSchema,
};
