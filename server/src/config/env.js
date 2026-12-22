// Loads variables from server/.env into process.env, then validates them.
// If anything required is missing or invalid, the app stops immediately with a clear
// message, instead of failing later in a confusing way (e.g. "secretOrPrivateKey must
// have a value" on the first login).
require('dotenv').config({ quiet: true });
const { z } = require('zod');

// An empty value in .env ("GEMINI_API_KEY=") counts as not set.
const optionalString = z
  .string()
  .optional()
  .transform((value) => value?.trim() || undefined);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_EXPIRES_IN: z.string().default('1d'),
    CLIENT_URL: z.url().default('http://localhost:5173'),
    // Optional: without a key, "Ask the docs" falls back to returning matching sections.
    GEMINI_API_KEY: optionalString,
    GEMINI_MODEL: optionalString,
    AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),
    // Abuse limits per IP address (see middleware/rateLimiters.js). Tests raise them.
    REGISTER_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(10),
    ASK_IP_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(30),
  })
  // A key without a model would fail on every question, so catch it at startup.
  .refine((env) => !env.GEMINI_API_KEY || env.GEMINI_MODEL, {
    path: ['GEMINI_MODEL'],
    error: 'GEMINI_MODEL is required when GEMINI_API_KEY is set (copy a model name from AI Studio)',
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables (check server/.env):');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

// Frozen so no other file can change config at runtime by accident.
module.exports = Object.freeze(parsed.data);
