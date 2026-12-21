// Shared setup for plan/assignment tests.
const request = require('supertest');
const app = require('../../src/app');
const { registerLead, registerDeveloper, createProject } = require('./auth');

// A (no deps), B → A, C → A and B, D → C. dependsOn uses step POSITIONS.
const ABCD_STEPS = [
  { title: 'Install tools', type: 'setup', estimatedMinutes: 30 },
  { title: 'Clone the repo', type: 'setup', dependsOn: [0] },
  { title: 'Run the app', type: 'task', dependsOn: [0, 1] },
  { title: 'First pull request', type: 'task', dependsOn: [2] },
];

async function createPlan(lead, projectId, body = {}) {
  const res = await request(app)
    .post(`/api/projects/${projectId}/plans`)
    .set('Authorization', lead.auth)
    .send({ title: 'Backend onboarding', steps: ABCD_STEPS, ...body });
  if (res.status !== 201) throw new Error(`create plan failed: ${JSON.stringify(res.body)}`);
  return res.body.data.plan;
}

/** Lead + project + developer member + ABCD plan. */
async function setupProjectWithPlan() {
  const lead = await registerLead();
  const project = await createProject(lead);
  const dev = await registerDeveloper(project.inviteCode);
  const plan = await createPlan(lead, project._id);
  return { lead, project, dev, plan };
}

async function assign(lead, planId, developerId) {
  return request(app)
    .post(`/api/plans/${planId}/assign`)
    .set('Authorization', lead.auth)
    .send({ developerId });
}

module.exports = { ABCD_STEPS, createPlan, setupProjectWithPlan, assign };
