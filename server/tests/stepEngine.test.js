// Phase 4: pure dependency logic (no database).
const { findCycle } = require('../src/utils/dependencyGraph');
const {
  STATUS,
  initialStepStatus,
  refreshStatuses,
  calculateProgress,
} = require('../src/utils/stepEngine');

describe('findCycle', () => {
  it('returns null for a valid plan (chain and diamond)', () => {
    expect(findCycle([[], [0], [1]])).toBeNull(); // 0 ← 1 ← 2
    expect(findCycle([[], [0], [0], [1, 2]])).toBeNull(); // diamond
    expect(findCycle([[], [], []])).toBeNull(); // no dependencies
  });

  it('finds a 2-step and a 3-step cycle and reports the path', () => {
    expect(findCycle([[1], [0]])).toEqual([0, 1, 0]);
    expect(findCycle([[2], [0], [1]])).toEqual([0, 2, 1, 0]);
  });

  it('finds a cycle that does not include the first step', () => {
    expect(findCycle([[], [2], [1]])).toEqual([1, 2, 1]);
  });
});

// The plan used everywhere in Phase 4:
//   A (no deps), B depends on A, C depends on A AND B, D depends on C
const steps = [
  { _id: 'A', dependsOn: [] },
  { _id: 'B', dependsOn: ['A'] },
  { _id: 'C', dependsOn: ['A', 'B'] },
  { _id: 'D', dependsOn: ['C'] },
];
const statusOf = (stepStatus) => Object.fromEntries(stepStatus.map((s) => [s.stepId, s.status]));
const complete = (stepStatus, id) => {
  stepStatus.find((s) => s.stepId === id).status = STATUS.DONE;
  return refreshStatuses(steps, stepStatus);
};

describe('step engine', () => {
  it('starts with only steps without dependencies available', () => {
    expect(statusOf(initialStepStatus(steps))).toEqual({
      A: 'available',
      B: 'locked',
      C: 'locked',
      D: 'locked',
    });
  });

  it('unlocks C only after BOTH A and B are done, then D after C', () => {
    const stepStatus = initialStepStatus(steps);

    complete(stepStatus, 'A');
    expect(statusOf(stepStatus)).toMatchObject({ B: 'available', C: 'locked' });

    complete(stepStatus, 'B');
    expect(statusOf(stepStatus)).toMatchObject({ C: 'available', D: 'locked' });

    complete(stepStatus, 'C');
    expect(statusOf(stepStatus).D).toBe('available');
  });

  it('never changes done or blocked steps automatically', () => {
    const stepStatus = initialStepStatus(steps);
    stepStatus[0].status = STATUS.BLOCKED;
    refreshStatuses(steps, stepStatus);

    expect(statusOf(stepStatus)).toMatchObject({ A: 'blocked', B: 'locked' });
  });

  it('adds an entry for a step added to the plan later', () => {
    const stepStatus = initialStepStatus(steps);
    const withNewStep = [...steps, { _id: 'E', dependsOn: [] }];

    refreshStatuses(withNewStep, stepStatus);

    expect(statusOf(stepStatus).E).toBe('available');
  });

  it('calculates progress as a rounded percentage', () => {
    const make = (done, total) =>
      Array.from({ length: total }, (_, i) => ({ status: i < done ? 'done' : 'locked' }));

    expect(calculateProgress(make(3, 7))).toBe(43); // 42.86 → 43
    expect(calculateProgress(make(1, 3))).toBe(33);
    expect(calculateProgress(make(4, 4))).toBe(100);
    expect(calculateProgress([])).toBe(0);
  });
});
