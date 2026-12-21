const { z } = require('zod');

const title = z
  .string({ error: 'Title is required' })
  .trim()
  .min(2, { error: 'Title must be at least 2 characters' })
  .max(150, { error: 'Title must be 150 characters or fewer' });

const content = z
  .string({ error: 'Content is required' })
  .trim()
  .min(1, { error: 'Content cannot be empty' })
  .max(100000, { error: 'Content must be 100,000 characters or fewer' });

const createDocSchema = z.object({ title, content });

const updateDocSchema = createDocSchema.partial().refine((data) => Object.keys(data).length > 0, {
  error: 'Provide at least one field to update',
});

// GET /api/projects/:id/docs/search?q=...
const searchQuerySchema = z.object({
  q: z
    .string({ error: 'Search text (q) is required' })
    .trim()
    .min(2, { error: 'Search text must be at least 2 characters' })
    .max(200, { error: 'Search text must be 200 characters or fewer' }),
});

module.exports = { createDocSchema, updateDocSchema, searchQuerySchema };
