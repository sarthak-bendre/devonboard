// Security review fix: sign-ups are limited per IP, so one person cannot create many
// accounts (each with its own AI quota). Low limit set BEFORE the app is loaded.
process.env.REGISTER_LIMIT_PER_HOUR = '3';

const request = require('supertest');
const app = require('../src/app');
const { connectTestDB, closeTestDB } = require('./helpers/db');

beforeAll(connectTestDB);
afterAll(closeTestDB);

const register = (n, body = {}) =>
  request(app)
    .post('/api/auth/register')
    .send({ name: `User ${n}`, email: `user${n}@example.com`, password: 'password123', ...body });

it('allows 3 sign-up attempts per hour per IP, counting failed ones, then returns 429', async () => {
  expect((await register(1)).status).toBe(201);
  expect((await register(2)).status).toBe(201);
  // A failed attempt (invalid body) still counts: limits also slow down email probing.
  expect((await register(3, { email: 'not-an-email' })).status).toBe(400);

  const blocked = await register(4);
  expect(blocked.status).toBe(429);
  expect(blocked.body).toEqual({
    success: false,
    message: 'Too many sign-ups from this network. Please try again later.',
  });
  expect(blocked.headers).toHaveProperty('ratelimit');
});

it('does not limit login with the register limiter', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'user1@example.com', password: 'password123' });
  expect(res.status).toBe(200);
});
