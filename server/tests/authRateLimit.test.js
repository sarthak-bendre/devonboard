// Phase 2C: login rate limiting. In its own file because Jest gives each test file a
// fresh copy of the app, so the limiter's counter starts at zero here.
const request = require('supertest');
const app = require('../src/app');
const { connectTestDB, closeTestDB } = require('./helpers/db');

beforeAll(connectTestDB);
afterAll(closeTestDB);

const user = { name: 'Asha Lead', email: 'asha@example.com', password: 'password123' };
const login = (password) =>
  request(app).post('/api/auth/login').send({ email: user.email, password });

it('allows 5 failed logins, then blocks with 429; successful logins do not count', async () => {
  await request(app).post('/api/auth/register').send(user);

  // A correct login before the failures must not use up an attempt.
  expect((await login(user.password)).status).toBe(200);

  for (let i = 0; i < 5; i++) {
    expect((await login('wrong-password')).status).toBe(401);
  }

  const blocked = await login('wrong-password');
  expect(blocked.status).toBe(429);
  expect(blocked.body).toEqual({
    success: false,
    message: 'Too many failed login attempts. Please try again in 15 minutes.',
  });
  expect(blocked.headers).toHaveProperty('ratelimit');

  // Even the correct password is blocked until the window resets.
  expect((await login(user.password)).status).toBe(429);
});
