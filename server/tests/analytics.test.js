// Phase 5: the analytics dashboard. Data is built through the real API (assign,
// complete, block), then the numbers are checked by hand-calculated expectations.
jest.mock('../src/services/llm.client');

const request = require('supertest');
const app = require('../src/app');
const Assignment = require('../src/models/Assignment');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/db');
const { registerLead, registerDeveloper, createProject } = require('./helpers/auth');
const { createPlan, assign } = require('./helpers/plans');

beforeAll(connectTestDB);
afterEach(clearTestDB);
afterAll(closeTestDB);

const HOUR = 60 * 60 * 1000;

const act = (user, assignmentId, stepId, action, body) =>
  request(app)
    .patch(`/api/assignments/${assignmentId}/steps/${stepId}/${action}`)
    .set('Authorization', user.auth)
    .send(body);

const dashboard = (user, projectId) =>
  request(app).get(`/api/analytics/projects/${projectId}`).set('Authorization', user.auth);

/**
 * ABCD plan (A; B→A; C→A,B; D→C) with three developers:
 *   Asha: all 4 done, finished 10h after assignment          → 100%
 *   Ben:  A done, B blocked ("Cannot clone")                 → 25%, current: none
 *   Cara: A done, B done, C blocked ("Port in use")          → 50%
 */
async function setup() {
  const lead = await registerLead();
  const project = await createProject(lead);
  const plan = await createPlan(lead, project._id);
  const [A, B, C, D] = plan.steps.map((s) => s._id);

  const devs = {};
  for (const name of ['Asha', 'Ben', 'Cara']) {
    const dev = await registerDeveloper(project.inviteCode, { name });
    const assignment = (await assign(lead, plan._id, dev.user._id)).body.data.assignment;
    devs[name] = { ...dev, assignmentId: assignment._id };
  }

  for (const step of [A, B, C, D]) await act(devs.Asha, devs.Asha.assignmentId, step, 'complete');
  await act(devs.Ben, devs.Ben.assignmentId, A, 'complete');
  await act(devs.Ben, devs.Ben.assignmentId, B, 'block', { note: 'Cannot clone' });
  await act(devs.Cara, devs.Cara.assignmentId, A, 'complete');
  await act(devs.Cara, devs.Cara.assignmentId, B, 'complete');
  await act(devs.Cara, devs.Cara.assignmentId, C, 'block', { note: 'Port in use' });

  // Make Asha's completion take exactly 10 hours.
  const finished = await Assignment.findById(devs.Asha.assignmentId);
  await Assignment.collection.updateOne(
    { _id: finished._id },
    { $set: { createdAt: new Date(finished.completedAt.getTime() - 10 * HOUR) } }
  );

  return { lead, project, plan, devs, ids: { A, B, C, D } };
}

describe('GET /api/analytics/projects/:id', () => {
  it('returns correct summary numbers', async () => {
    const { lead, project } = await setup();

    const res = await dashboard(lead, project._id);

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toEqual({
      developersAssigned: 3,
      completed: 1,
      averageProgress: 58.3, // (100 + 25 + 50) / 3
      averageCompletionHours: 10,
      openBlockers: 2,
    });
  });

  it('lists developers most-behind first with current step and blockers', async () => {
    const { lead, project } = await setup();

    const { developers } = (await dashboard(lead, project._id)).body.data;

    expect(developers.map((d) => [d.name, d.progress, d.currentStep])).toEqual([
      ['Ben', 25, null],
      ['Cara', 50, null],
      ['Asha', 100, null],
    ]);
    expect(developers[0].blockedSteps).toEqual([
      expect.objectContaining({ title: 'Clone the repo', note: 'Cannot clone' }),
    ]);
    expect(developers[2].completionHours).toBe(10);
    expect(JSON.stringify(developers)).not.toContain('passwordHash');
  });

  it('shows the first available step by plan order as the current step', async () => {
    const { lead, project, devs, ids } = await setup();
    await act(lead, devs.Ben.assignmentId, ids.B, 'unblock');

    const { developers } = (await dashboard(lead, project._id)).body.data;

    expect(developers.find((d) => d.name === 'Ben').currentStep).toBe('Clone the repo');
  });

  it('ranks bottleneck steps by how many developers are blocked on them', async () => {
    const { lead, project, plan, ids } = await setup();
    const extraDev = await registerDeveloper(project.inviteCode, { name: 'Dev' });
    const extra = (await assign(lead, plan._id, extraDev.user._id)).body.data.assignment;
    await act(extraDev, extra._id, ids.A, 'complete');
    await act(extraDev, extra._id, ids.B, 'block', { note: 'No repo access' });

    const { bottlenecks } = (await dashboard(lead, project._id)).body.data;

    expect(bottlenecks).toEqual([
      {
        stepId: ids.B,
        title: 'Clone the repo',
        planTitle: 'Backend onboarding',
        blockedCount: 2,
        notes: expect.arrayContaining(['Cannot clone', 'No repo access']),
      },
      expect.objectContaining({ title: 'Run the app', blockedCount: 1 }),
    ]);
  });

  it('does not count an assignment with a missing completedAt field as completed', async () => {
    const { lead, project, devs } = await setup();
    await Assignment.collection.updateOne(
      { _id: new Assignment.base.Types.ObjectId(devs.Ben.assignmentId) },
      { $unset: { completedAt: '' } }
    );

    const { summary } = (await dashboard(lead, project._id)).body.data;

    expect(summary.completed).toBe(1);
    expect(summary.averageCompletionHours).toBe(10);
  });

  it('returns zeros and empty lists for a project without assignments', async () => {
    const lead = await registerLead();
    const project = await createProject(lead);

    const res = await dashboard(lead, project._id);

    expect(res.body.data).toEqual({
      summary: {
        developersAssigned: 0,
        completed: 0,
        averageProgress: 0,
        averageCompletionHours: null,
        openBlockers: 0,
      },
      developers: [],
      bottlenecks: [],
      recentQuestions: [],
    });
  });

  it('includes recent "Ask the docs" questions', async () => {
    const { lead, project, devs } = await setup();
    await request(app)
      .post(`/api/projects/${project._id}/ask`)
      .set('Authorization', devs.Ben.auth)
      .send({ question: 'How do I clone the repo?' });

    const { recentQuestions } = (await dashboard(lead, project._id)).body.data;

    expect(recentQuestions[0]).toMatchObject({
      question: 'How do I clone the repo?',
      user: { name: 'Ben' },
    });
  });

  it('is only for the project owner (403 for members and other leads)', async () => {
    const { project, devs } = await setup();
    const otherLead = await registerLead();

    expect((await dashboard(devs.Asha, project._id)).status).toBe(403);
    expect((await dashboard(otherLead, project._id)).status).toBe(403);
  });
});
