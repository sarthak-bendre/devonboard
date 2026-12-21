// Test helpers that create users and projects through the real API, so tests use the
// same flow as the app. Each returns { user, token, auth } where auth is the header value.
const request = require('supertest');
const app = require('../../src/app');

let counter = 0;

async function registerUser(overrides = {}) {
  counter += 1;
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name: `User ${counter}`,
      email: `user${counter}@example.com`,
      password: 'password123',
      ...overrides,
    });
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  const { user, token } = res.body.data;
  return { user, token, auth: `Bearer ${token}` };
}

const registerLead = (overrides) => registerUser(overrides);

const registerDeveloper = (inviteCode, overrides) => registerUser({ ...overrides, inviteCode });

async function createProject(lead, body = {}) {
  const res = await request(app)
    .post('/api/projects')
    .set('Authorization', lead.auth)
    .send({ name: 'DevOnboard', ...body });
  if (res.status !== 201) throw new Error(`create project failed: ${JSON.stringify(res.body)}`);
  return res.body.data.project;
}

module.exports = { registerLead, registerDeveloper, createProject };
