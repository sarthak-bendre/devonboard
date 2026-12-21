// Loads variables from server/.env into process.env, then validates them.
// If anything required is missing or invalid, the app stops immediately with a clear
// message, instead of failing later in a confusing way (e.g. "secretOrPrivateKey must
// have a value" on the first login).
require('dotenv').config({ quiet: true });
const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  CLIENT_URL: z.url().default('http://localhost:5173'),
  // Optional: without a key, "Ask the docs" falls back to returning matching sections.
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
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
