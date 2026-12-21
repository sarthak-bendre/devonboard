const mongoose = require('mongoose');
const Assignment = require('../src/models/Assignment');
const Plan = require('../src/models/Plan');
const User = require('../src/models/User');
const { getProjectAnalytics } = require('../src/services/analytics.service');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/db');

beforeAll(connectTestDB);
afterEach(clearTestDB);
afterAll(closeTestDB);

describe('getProjectAnalytics', () => {
  it('returns stable defaults when a project has no assignments', async () => {
    const analytics = await getProjectAnalytics(new mongoose.Types.ObjectId());

    expect(analytics).toEqual({
      summary: {
        developersAssigned: 0,
        completed: 0,
        averageProgress: 0,
        averageCompletionHours: null,
        openBlockers: 0,
      },
      developers: [],
      bottlenecks: [],
    });
  });

  it('aggregates progress, completion time, current steps, and blocked-step bottlenecks', async () => {
    const projectId = new mongoose.Types.ObjectId();
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const blockedAt = new Date('2026-01-01T02:00:00.000Z');
    const users = await User.create([
      {
        name: 'Behind Dev',
        email: 'behind@example.com',
        passwordHash: 'secret',
        role: 'developer',
      },
      { name: 'Done Dev', email: 'done@example.com', passwordHash: 'secret', role: 'developer' },
    ]);
    const plan = await Plan.create({
      project: projectId,
      title: 'Backend onboarding',
      createdBy: new mongoose.Types.ObjectId(),
      steps: [
        { title: 'Second step', type: 'task', order: 2 },
        { title: 'First step', type: 'setup', order: 1 },
        { title: 'Third step', type: 'reading', order: 3 },
      ],
    });
    const [secondStep, firstStep, thirdStep] = plan.steps;

    await Assignment.create([
      {
        project: projectId,
        plan: plan._id,
        developer: users[0]._id,
        assignedBy: new mongoose.Types.ObjectId(),
        progress: 10,
        createdAt,
        stepStatus: [
          { stepId: secondStep._id, status: 'available' },
          { stepId: firstStep._id, status: 'blocked', blockerNote: 'Need credentials', blockedAt },
          { stepId: thirdStep._id, status: 'blocked', blockerNote: 'Waiting on access', blockedAt },
        ],
      },
      {
        project: projectId,
        plan: plan._id,
        developer: users[1]._id,
        assignedBy: new mongoose.Types.ObjectId(),
        progress: 40,
        completedAt: new Date('2026-01-01T12:20:00.000Z'),
        createdAt,
        stepStatus: [
          { stepId: firstStep._id, status: 'blocked', blockerNote: 'Tool unavailable', blockedAt },
        ],
      },
    ]);

    const analytics = await getProjectAnalytics(projectId.toString());

    expect(analytics.summary).toEqual({
      developersAssigned: 2,
      completed: 1,
      averageProgress: 25,
      averageCompletionHours: 12.3,
      openBlockers: 3,
    });
    expect(analytics.developers.map(({ progress }) => progress)).toEqual([10, 40]);
    expect(analytics.developers[0]).toMatchObject({
      developerId: users[0]._id,
      name: 'Behind Dev',
      email: 'behind@example.com',
      planTitle: 'Backend onboarding',
      // Review fix: the generated test expected 'First step', but that step is BLOCKED for
      // this developer. The rule is "first AVAILABLE step by order" → 'Second step'.
      currentStep: 'Second step',
      completionHours: null,
      blockedSteps: [
        {
          stepId: firstStep._id,
          title: 'First step',
          note: 'Need credentials',
          blockedAt,
        },
        {
          stepId: thirdStep._id,
          title: 'Third step',
          note: 'Waiting on access',
          blockedAt,
        },
      ],
    });
    expect(analytics.developers[1].completionHours).toBe(12.3);
    expect(analytics.bottlenecks).toEqual([
      {
        stepId: firstStep._id,
        title: 'First step',
        planTitle: 'Backend onboarding',
        blockedCount: 2,
        // Review fix: both blockers have the same blockedAt, so their order is not
        // defined; the test must not depend on it (it failed ~1 run in 6).
        notes: expect.arrayContaining(['Need credentials', 'Tool unavailable']),
      },
      {
        stepId: thirdStep._id,
        title: 'Third step',
        planTitle: 'Backend onboarding',
        blockedCount: 1,
        notes: ['Waiting on access'],
      },
    ]);
    expect(analytics.developers[0]).not.toHaveProperty('passwordHash');
  });
});
