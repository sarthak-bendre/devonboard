// In-memory MongoDB for tests: a real mongod process with no data on disk, started
// fresh for each test file. Tests never touch Atlas and leave nothing behind.
const os = require('os');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod;

async function connectTestDB() {
  mongod = await MongoMemoryServer.create();
  // The MongoDB driver (v7) loads Node's "os" module with a dynamic import(), which
  // Jest's CommonJS sandbox does not support. The import fails silently, the driver
  // sends an empty handshake, and MongoDB 8.x rejects it with "Missing required
  // sub-document 'driver'". Passing "os" ourselves avoids the dynamic import.
  // Only needed under Jest; the real server (src/config/db.js) is unaffected.
  await mongoose.connect(mongod.getUri(), { runtimeAdapters: { os } });
  // Build all unique indexes before tests run, so duplicate checks work reliably.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

// Empty every collection between tests so tests do not affect each other.
async function clearTestDB() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

async function closeTestDB() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

module.exports = { connectTestDB, clearTestDB, closeTestDB };
