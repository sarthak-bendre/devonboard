// Entry point (npm run dev / npm start).
// Connects to MongoDB first, and only then starts accepting requests, so no request
// ever reaches a route while the database is unavailable.
const env = require('./config/env');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    console.log(`API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  // Graceful shutdown (Ctrl+C locally, SIGTERM on Render): stop taking new requests,
  // let in-flight ones finish, then close the database connection.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

// A promise rejected with no .catch anywhere is a bug: log it and stop, rather than
// keep running in an unknown state.
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
  process.exit(1);
});

start();
