// Runs before every test file (see "jest.setupFiles" in package.json).
// dotenv never overwrites variables that already exist, so these values win over
// server/.env: tests never touch the real Atlas database, and they also run on a
// machine with no .env at all (e.g. a fresh clone or CI).
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/devonboard-test'; // replaced by in-memory DB in Phase 2
process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters-long';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.GEMINI_API_KEY = '';
// Test files register many users from one IP, so the per-IP limits are high here.
// registerRateLimit.test.js and askRateLimit.test.js overwrite them with low values
// before they load the app (each test file gets a fresh copy of the modules).
process.env.REGISTER_LIMIT_PER_HOUR = '10000';
process.env.ASK_IP_LIMIT_PER_MINUTE = '10000';
