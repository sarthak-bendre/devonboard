// Opens and closes the MongoDB connection through Mongoose.
// Mongoose keeps one shared connection, so models used anywhere in the app use it.
const mongoose = require('mongoose');
const env = require('./env');

async function connectDB() {
  // Fail after 10s instead of hanging if Atlas is unreachable (e.g. IP not allowed).
  const conn = await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);

  // Log problems that happen after the first successful connection.
  mongoose.connection.on('error', (err) => console.error('MongoDB error:', err.message));
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
