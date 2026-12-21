// The step dependency engine: pure functions (no database), so they are easy to test.
//
// Every assignment keeps one status per plan step:
//   locked    → at least one dependency is not done yet
//   available → all dependencies are done; the developer can work on it
//   done      → completed (final)
//   blocked   → the developer flagged a problem; only the lead can unblock it
//
// Dependencies always come from the PLAN (the template); statuses from the ASSIGNMENT.

const STATUS = Object.freeze({
  LOCKED: 'locked',
  AVAILABLE: 'available',
  DONE: 'done',
  BLOCKED: 'blocked',
});

const idOf = (value) => String(value);

/** Statuses for a brand-new assignment: steps without dependencies start available. */
function initialStepStatus(steps) {
  return steps.map((step) => ({
    stepId: step._id,
    status: step.dependsOn.length === 0 ? STATUS.AVAILABLE : STATUS.LOCKED,
  }));
}

/**
 * Recalculate locked/available for every step that is not done or blocked.
 * Called after a step is completed (to unlock dependents) and after a plan is edited.
 *
 * One pass is enough: whether a step is ready depends only on the set of DONE steps,
 * and this function never marks anything done, so that set cannot change mid-loop.
 *
 * Mutates and returns stepStatus (so it works on a Mongoose array too).
 * Steps added to the plan after assignment get a new entry here.
 */
function refreshStatuses(steps, stepStatus) {
  const doneIds = new Set(
    stepStatus.filter((entry) => entry.status === STATUS.DONE).map((entry) => idOf(entry.stepId))
  );
  const entryById = new Map(stepStatus.map((entry) => [idOf(entry.stepId), entry]));

  for (const step of steps) {
    let entry = entryById.get(idOf(step._id));
    if (!entry) {
      stepStatus.push({ stepId: step._id, status: STATUS.LOCKED });
      entry = stepStatus[stepStatus.length - 1];
    }

    // Done is final; blocked waits for the lead. Neither changes automatically.
    if (entry.status === STATUS.DONE || entry.status === STATUS.BLOCKED) continue;

    const ready = step.dependsOn.every((depId) => doneIds.has(idOf(depId)));
    entry.status = ready ? STATUS.AVAILABLE : STATUS.LOCKED;
  }

  return stepStatus;
}

/** round(done / total × 100); 0 for an empty plan. */
function calculateProgress(stepStatus) {
  if (stepStatus.length === 0) return 0;
  const done = stepStatus.filter((entry) => entry.status === STATUS.DONE).length;
  return Math.round((done / stepStatus.length) * 100);
}

module.exports = { STATUS, initialStepStatus, refreshStatuses, calculateProgress };
