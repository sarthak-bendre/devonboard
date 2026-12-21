// Phase 4B: the assignment engine through the API.
const request = require('supertest');
const app = require('../src/app');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/db');
const { registerLead, registerDeveloper } = require('./helpers/auth');
const { setupProjectWithPlan, assign } = require('./helpers/plans');

beforeAll(connectTestDB);
afterEach(clearTestDB);
afterAll(closeTestDB);

const stepAction = (user, assignmentId, stepId, action, body) =>
  request(app)
    .patch(`/api/assignments/${assignmentId}/steps/${stepId}/${action}`)
    .set('Authorization', user.auth)
    .send(body);

const statuses = (assignment) => assignment.steps.map((s) => s.status);

// Lead, developer, ABCD plan assigned to the developer.
async function setupAssigned() {
  const ctx = await setupProjectWithPlan();
  const res = await assign(ctx.lead, ctx.plan._id, ctx.dev.user._id);
  const [A, B, C, D] = ctx.plan.steps.map((s) => s._id);
  return { ...ctx, assignment: res.body.data.assignment, ids: { A, B, C, D } };
}

describe('assigning a plan', () => {
  it('creates the assignment with only dependency-free steps available', async () => {
    const { assignment, ids } = await setupAssigned();

    expect(statuses(assignment)).toEqual(['available', 'locked', 'locked', 'locked']);
    expect(assignment.progress).toBe(0);
    expect(assignment.currentStepId).toBe(ids.A);
  });

  it('rejects duplicates (409) and non-members (400)', async () => {
    const { lead, dev, plan } = await setupAssigned();
    const outsider = await registerDeveloper(undefined); // registers as a lead (no code)
    const otherLead = await registerLead();

    expect((await assign(lead, plan._id, dev.user._id)).status).toBe(409);
    expect((await assign(lead, plan._id, outsider.user._id)).status).toBe(400);
    expect((await assign(lead, plan._id, otherLead.user._id)).status).toBe(400);
  });

  it("only the project's owner can assign (403)", async () => {
    const { dev, plan } = await setupAssigned();
    const otherLead = await registerLead();

    expect((await assign(otherLead, plan._id, dev.user._id)).status).toBe(403);
  });

  it('shows the developer their assignments with merged step data', async () => {
    const { dev } = await setupAssigned();

    const res = await request(app).get('/api/assignments/me').set('Authorization', dev.auth);

    expect(res.status).toBe(200);
    expect(res.body.data.assignments).toHaveLength(1);
    expect(res.body.data.assignments[0].steps[0]).toMatchObject({
      title: 'Install tools',
      type: 'setup',
      status: 'available',
    });
  });
});

describe('completing steps', () => {
  it('follows A → B → (A+B) → C → D and reaches 100% with completedAt', async () => {
    const { dev, assignment, ids } = await setupAssigned();
    const complete = (stepId) => stepAction(dev, assignment._id, stepId, 'complete');

    let res = await complete(ids.A);
    expect(statuses(res.body.data.assignment)).toEqual(['done', 'available', 'locked', 'locked']);
    expect(res.body.data.progress).toBe(25);

    res = await complete(ids.B);
    expect(statuses(res.body.data.assignment)).toEqual(['done', 'done', 'available', 'locked']);

    await complete(ids.C);
    res = await complete(ids.D);
    expect(res.body.data.progress).toBe(100);
    expect(res.body.data.assignment.completedAt).not.toBeNull();
    expect(res.body.data.assignment.currentStepId).toBeNull();
  });

  it('returns 409 for a locked step and for a step that is already done', async () => {
    const { dev, assignment, ids } = await setupAssigned();

    const locked = await stepAction(dev, assignment._id, ids.C, 'complete');
    await stepAction(dev, assignment._id, ids.A, 'complete');
    const again = await stepAction(dev, assignment._id, ids.A, 'complete');

    expect(locked.status).toBe(409);
    expect(locked.body.message).toBe('This step is locked: finish the steps it depends on first');
    expect(again.status).toBe(409);
    expect(again.body.message).toBe('This step is already done');
  });

  it("hides other developers' assignments (404) and blocks leads (403)", async () => {
    const { lead, project, assignment, ids } = await setupAssigned();
    const otherDev = await registerDeveloper(project.inviteCode);

    const asOtherDev = await stepAction(otherDev, assignment._id, ids.A, 'complete');
    const asLead = await stepAction(lead, assignment._id, ids.A, 'complete');

    expect(asOtherDev.status).toBe(404);
    expect(asLead.status).toBe(403);
  });

  it('returns 404 for a step that is not in the plan', async () => {
    const { dev, assignment } = await setupAssigned();

    const res = await stepAction(dev, assignment._id, '0123456789abcdef01234567', 'complete');

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Step not found in this assignment');
  });
});

describe('blocking and unblocking', () => {
  it('developer blocks with a note; lead unblocks; note is kept', async () => {
    const { lead, dev, assignment, ids } = await setupAssigned();

    const noNote = await stepAction(dev, assignment._id, ids.A, 'block', {});
    const blocked = await stepAction(dev, assignment._id, ids.A, 'block', {
      note: 'Docker does not start on Windows',
    });
    const completeBlocked = await stepAction(dev, assignment._id, ids.A, 'complete');
    const unblocked = await stepAction(lead, assignment._id, ids.A, 'unblock');

    expect(noNote.status).toBe(400);
    expect(blocked.status).toBe(200);
    expect(blocked.body.data.assignment.steps[0]).toMatchObject({
      status: 'blocked',
      blockerNote: 'Docker does not start on Windows',
    });
    expect(completeBlocked.status).toBe(409);
    expect(unblocked.status).toBe(200);
    expect(unblocked.body.data.assignment.steps[0]).toMatchObject({
      status: 'available',
      blockerNote: 'Docker does not start on Windows',
    });
  });

  it('cannot block a locked step, unblock a non-blocked step (409)', async () => {
    const { lead, dev, assignment, ids } = await setupAssigned();

    const blockLocked = await stepAction(dev, assignment._id, ids.B, 'block', { note: 'Stuck!' });
    const unblockAvailable = await stepAction(lead, assignment._id, ids.A, 'unblock');

    expect(blockLocked.status).toBe(409);
    expect(unblockAvailable.status).toBe(409);
  });

  it('only the owning lead can unblock (403 for developers and other leads)', async () => {
    const { dev, assignment, ids } = await setupAssigned();
    const otherLead = await registerLead();
    await stepAction(dev, assignment._id, ids.A, 'block', { note: 'Stuck here' });

    expect((await stepAction(dev, assignment._id, ids.A, 'unblock')).status).toBe(403);
    expect((await stepAction(otherLead, assignment._id, ids.A, 'unblock')).status).toBe(403);
  });
});

describe('plan changes after assignment', () => {
  it('adding a step to a finished plan reopens the assignment', async () => {
    const { lead, dev, plan, assignment, ids } = await setupAssigned();
    for (const id of [ids.A, ids.B, ids.C, ids.D]) {
      await stepAction(dev, assignment._id, id, 'complete');
    }

    const steps = plan.steps.map((s) => ({
      _id: s._id,
      title: s.title,
      type: s.type,
      dependsOn: s.dependsOn.map((dep) => plan.steps.findIndex((x) => x._id === dep)),
    }));
    steps.push({ title: 'Meet the team', type: 'task' });
    await request(app)
      .patch(`/api/plans/${plan._id}`)
      .set('Authorization', lead.auth)
      .send({ steps });

    const res = await request(app)
      .get(`/api/assignments/${assignment._id}`)
      .set('Authorization', dev.auth);
    expect(res.body.data.assignment.progress).toBe(80);
    expect(res.body.data.assignment.completedAt).toBeNull();
    expect(res.body.data.assignment.steps[4].status).toBe('available');
  });
});
