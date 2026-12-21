const { z } = require('zod');

const INVITE_CODE_PATTERN =
  /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;

const inviteCodeSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z
    .string({ error: 'Invite code must be a string' })
    .trim()
    .toUpperCase()
    .regex(INVITE_CODE_PATTERN, {
      error: 'Invite code must use the format K7QM-2XPA',
    })
    .optional()
);

const registerSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(2, { error: 'Name must be at least 2 characters' })
    .max(60, { error: 'Name must be 60 characters or fewer' }),
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email({ error: 'Please enter a valid email address' }),
  password: z
    .string({ error: 'Password is required' })
    .min(8, { error: 'Password must be at least 8 characters' })
    // bcrypt only uses the first 72 BYTES. .max(72) counts characters, and characters
    // like emoji or Devanagari take 2–4 bytes each, so check the UTF-8 byte length.
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
      error: 'Password is too long (max 72 bytes)',
    }),
  inviteCode: inviteCodeSchema,
});

const loginSchema = z.object({
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email({ error: 'Please enter a valid email address' }),
  password: z.string({ error: 'Password is required' }).refine((value) => value.trim().length > 0, {
    error: 'Password is required',
  }),
});

module.exports = { registerSchema, loginSchema };
