const { z } = require('zod');

const name = z
  .string({ error: 'Name is required' })
  .trim()
  .min(2, { error: 'Name must be at least 2 characters' })
  .max(100, { error: 'Name must be 100 characters or fewer' });

const description = z
  .string()
  .trim()
  .max(2000, { error: 'Description must be 2000 characters or fewer' });

const techStack = z
  .array(z.string().trim().min(1).max(40), { error: 'Tech stack must be a list of strings' })
  .max(20, { error: 'Tech stack can have at most 20 items' });

// Empty string clears the link; otherwise it must be an http(s) URL
// (blocks things like "javascript:alert(1)" that would be dangerous in a link).
const repoUrl = z.union([
  z.literal(''),
  z.url({ protocol: /^https?$/, error: 'Repository URL must start with http:// or https://' }),
]);

const createProjectSchema = z.object({
  name,
  description: description.optional(),
  techStack: techStack.optional(),
  repoUrl: repoUrl.optional(),
});

// PATCH: every field optional, but an empty body is a mistake.
const updateProjectSchema = createProjectSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    error: 'Provide at least one field to update',
  });

module.exports = { createProjectSchema, updateProjectSchema };
