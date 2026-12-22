// Security review fix: "Ask the docs" is also limited per IP, so several accounts on one
// IP share one allowance (the per-user limit of 10/min is tested in ai.test.js).
// Low limit set BEFORE the app is loaded. GEMINI_API_KEY is empty, so no AI is called.
process.env.ASK_IP_LIMIT_PER_MINUTE = '5';

const request = require('supertest');
const app = require('../src/app');
const { connectTestDB, closeTestDB } = require('./helpers/db');
const { registerLead, registerDeveloper, createProject } = require('./helpers/auth');

beforeAll(connectTestDB);
afterAll(closeTestDB);

const ask = (user, projectId) =>
  request(app)
    .post(`/api/projects/${projectId}/ask`)
    .set('Authorization', user.auth)
    .send({ question: 'How do I run the tests?' });

it('shares one per-IP allowance between accounts, below the per-user limit', async () => {
  const lead = await registerLead();
  const project = await createProject(lead);
  const devA = await registerDeveloper(project.inviteCode);
  const devB = await registerDeveloper(project.inviteCode);

  for (let i = 0; i < 3; i++) expect((await ask(devA, project._id)).status).toBe(200);
  for (let i = 0; i < 2; i++) expect((await ask(devB, project._id)).status).toBe(200);

  // devB has asked only twice (per-user limit is 10), but the IP has used all 5.
  const blocked = await ask(devB, project._id);
  expect(blocked.status).toBe(429);
  expect(blocked.body.message).toBe('Too many questions from this network. Please wait a minute.');
});
