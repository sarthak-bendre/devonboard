// Phase 4A: plan CRUD and dependency validation.
const request = require('supertest');
const app = require('../src/app');
const Assignment = require('../src/models/Assignment');
const Plan = require('../src/models/Plan');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/db');
const { registerLead, createProject } = require('./helpers/auth');
const { ABCD_STEPS, createPlan, setupProjectWithPlan, assign } = require('./helpers/plans');

beforeAll(connectTestDB);
afterEach(clearTestDB);
afterAll(closeTestDB);

const postPlan = (user, projectId, body) =>
  request(app).post(`/api/projects/${projectId}/plans`).set('Authorization', user.auth).send(body);

describe('creating plans', () => {
  it('turns dependsOn positions into step ids and sets order', async () => {
    const { plan } = await setupProjectWithPlan();
    const [a, b, c, d] = plan.steps;

    expect(plan.steps.map((s) => s.order)).toEqual([0, 1, 2, 3]);
    expect(b.dependsOn).toEqual([a._id]);
    expect(c.dependsOn).toEqual([a._id, b._id]);
    expect(d.dependsOn).toEqual([c._id]);
    expect(a.estimatedMinutes).toBe(30);
  });

  it('rejects self-dependency, out-of-range positions and cycles (400)', async () => {
    const lead = await registerLead();
    const project = await createProject(lead);
    const step = (title, dependsOn) => ({ title, type: 'task', dependsOn });

    const self = await postPlan(lead, project._id, { title: 'P1', steps: [step('Aa', [0])] });
    const range = await postPlan(lead, project._id, { title: 'P2', steps: [step('Aa', [5])] });
    const cycle = await postPlan(lead, project._id, {
      title: 'P3',
      steps: [step('Setup', [2]), step('Build', [0]), step('Deploy', [1])],
    });

    expect(self.status).toBe(400);
    expect(self.body.errors[0]).toEqual({
      field: 'steps.0.dependsOn',
      message: 'A step cannot depend on itself',
    });
    expect(range.status).toBe(400);
    expect(cycle.status).toBe(400);
    expect(cycle.body.message).toBe(
      'Steps depend on each other in a cycle: "Setup" → "Deploy" → "Build" → "Setup"'
    );
    expect(await Plan.countDocuments()).toBe(0);
  });

  it('rejects docRefs from another project (400) and accepts its own docs', async () => {
    const lead = await registerLead();
    const project = await createProject(lead);
    const other = await createProject(lead, { name: 'Other' });
    const docIn = async (projectId) =>
      (
        await request(app)
          .post(`/api/projects/${projectId}/docs`)
          .set('Authorization', lead.auth)
          .send({ title: 'Guide', content: '# Hi\nThere' })
      ).body.data.doc._id;
    const ownDoc = await docIn(project._id);
    const foreignDoc = await docIn(other._id);

    const bad = await postPlan(lead, project._id, {
      title: 'Plan',
      steps: [{ title: 'Read', type: 'reading', docRefs: [foreignDoc] }],
    });
    const good = await postPlan(lead, project._id, {
      title: 'Plan',
      steps: [{ title: 'Read', type: 'reading', docRefs: [ownDoc] }],
    });

    expect(bad.status).toBe(400);
    expect(good.status).toBe(201);
  });

  it('validates the body: no steps, bad type (400); developers cannot create (403)', async () => {
    const { lead, dev, project } = await setupProjectWithPlan();

    const noSteps = await postPlan(lead, project._id, { title: 'Empty', steps: [] });
    const badType = await postPlan(lead, project._id, {
      title: 'Bad',
      steps: [{ title: 'Xx', type: 'party' }],
    });
    const asDev = await postPlan(dev, project._id, { title: 'Mine', steps: ABCD_STEPS });

    expect(noSteps.status).toBe(400);
    expect(badType.status).toBe(400);
    expect(badType.body.errors[0].field).toBe('steps.0.type');
    expect(asDev.status).toBe(403);
  });
});

describe('reading, editing and deleting plans', () => {
  it('lets project members list and read plans', async () => {
    const { dev, project, plan } = await setupProjectWithPlan();

    const list = await request(app)
      .get(`/api/projects/${project._id}/plans`)
      .set('Authorization', dev.auth);
    const one = await request(app).get(`/api/plans/${plan._id}`).set('Authorization', dev.auth);

    expect(list.body.data.plans).toHaveLength(1);
    expect(one.status).toBe(200);
  });

  it('keeps step ids when editing, so assigned developers keep their progress', async () => {
    const { lead, dev, plan } = await setupProjectWithPlan();
    await assign(lead, plan._id, dev.user._id);

    // Rename step A and add a new step E that depends on D.
    const steps = plan.steps.map((s, i) => ({ ...ABCD_STEPS[i], _id: s._id }));
    steps[0].title = 'Install Node and Git';
    steps.push({ title: 'Meet the team', type: 'task', dependsOn: [3] });

    const res = await request(app)
      .patch(`/api/plans/${plan._id}`)
      .set('Authorization', lead.auth)
      .send({ steps });

    expect(res.status).toBe(200);
    expect(res.body.data.plan.steps[0]._id).toBe(plan.steps[0]._id);
    expect(res.body.data.plan.steps[0].title).toBe('Install Node and Git');
    const assignment = await Assignment.findOne({ plan: plan._id });
    expect(assignment.stepStatus).toHaveLength(5);
    expect(assignment.stepStatus[4].status).toBe('locked');
  });

  it('refuses to remove steps from an assigned plan (409), allows it when unassigned', async () => {
    const { lead, dev, plan, project } = await setupProjectWithPlan();
    const unassigned = await createPlan(lead, project._id, { title: 'Second plan' });
    await assign(lead, plan._id, dev.user._id);
    const firstThree = (p) => p.steps.slice(0, 3).map((s, i) => ({ ...ABCD_STEPS[i], _id: s._id }));

    const assignedRes = await request(app)
      .patch(`/api/plans/${plan._id}`)
      .set('Authorization', lead.auth)
      .send({ steps: firstThree(plan) });
    const unassignedRes = await request(app)
      .patch(`/api/plans/${unassigned._id}`)
      .set('Authorization', lead.auth)
      .send({ steps: firstThree(unassigned) });

    expect(assignedRes.status).toBe(409);
    expect(unassignedRes.status).toBe(200);
    expect(unassignedRes.body.data.plan.steps).toHaveLength(3);
  });

  it('rejects a step _id from a different plan (400)', async () => {
    const { lead, plan, project } = await setupProjectWithPlan();
    const other = await createPlan(lead, project._id, { title: 'Other plan' });

    const res = await request(app)
      .patch(`/api/plans/${plan._id}`)
      .set('Authorization', lead.auth)
      .send({ steps: [{ _id: other.steps[0]._id, title: 'Stolen', type: 'task' }] });

    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('steps.0._id');
  });

  it('deleting a plan removes its assignments; deleting the project removes plans', async () => {
    const { lead, dev, plan, project } = await setupProjectWithPlan();
    await assign(lead, plan._id, dev.user._id);

    await request(app).delete(`/api/plans/${plan._id}`).set('Authorization', lead.auth);
    expect(await Assignment.countDocuments()).toBe(0);

    await createPlan(lead, project._id);
    await request(app).delete(`/api/projects/${project._id}`).set('Authorization', lead.auth);
    expect(await Plan.countDocuments()).toBe(0);
  });
});
