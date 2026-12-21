// Builds and configures the Express app, but does NOT start listening or connect to
// the database. That lets tests import the app directly with Supertest.
//
// Order matters: Express runs middleware top to bottom for every request.
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const env = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// On Render the app runs behind a proxy: trust its X-Forwarded-For header so the rate
// limiter sees each user's real IP instead of the proxy's IP for everyone.
if (env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// 1. Security headers first, so they are on every response (including errors).
app.use(helmet());

// 2. Only our React client may call the API from a browser.
app.use(cors({ origin: env.CLIENT_URL }));

// 3. Parse JSON bodies into req.body (1 MB is enough for long markdown docs).
app.use(express.json({ limit: '1mb' }));

// 4. Log each request (method, URL, status, time). Skipped in tests to keep output clean.
if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// 5. All API routes live under /api. The root URL just says what this server is,
//    so opening http://localhost:5000 in a browser is not a confusing 404.
app.get('/', (_req, res) => {
  res.json({
    success: true,
    data: {
      name: 'DevOnboard API',
      health: '/api/health',
      client: env.CLIENT_URL,
    },
  });
});
app.use('/api', routes);

// 6. No route matched → 404.
app.use(notFound);

// 7. Must be last: turns any error into the standard JSON error response.
app.use(errorHandler);

module.exports = app;
