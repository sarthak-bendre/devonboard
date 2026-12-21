const { z } = require('zod');

const askSchema = z.object({
  question: z
    .string({ error: 'Question is required' })
    .trim()
    .min(3, { error: 'Question must be at least 3 characters' })
    .max(500, { error: 'Question must be 500 characters or fewer' }),
});

module.exports = { askSchema };
