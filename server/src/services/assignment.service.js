// The assignment engine: assigning plans and moving steps between statuses.
// All status rules (which step may change, and how) live here and in utils/stepEngine.
const Assignment = require('../models/Assignment');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const {
  STATUS,
  initialStepStatus,
  refreshStatuses,
  calculateProgress,
} = require('../utils/stepEngine');
const { getOwnedProject } = require('./project.service');
const { getOwnedPlan } = require('./plan.service');

// Load the plan's steps (with doc titles) together with the assignment.
const PLAN_POPULATE = {
  path: 'plan',
  select: 'title description steps',
  populate: { path: 'steps.docRefs', select: 'title' },
};

/**
 * Merge the plan's steps with this developer's statuses into one list for the UI:
 * [{ _id, title, type, ..., status, completedAt, blockerNote }]
 */
function toView(assignment) {
  const { plan } = assignment;
  const statusById = new Map(assignment.stepStatus.map((entry) => [String(entry.stepId), entry]));

  const steps = [...plan.steps]
    .sort((a, b) => a.order - b.order)
    .map((step) => {
      const entry = statusById.get(String(step._id)) || {};
      return {
        _id: step._id,
        title: step.title,
        description: step.description,
        type: step.type,
        estimatedMinutes: step.estimatedMinutes,
        order: step.order,
        dependsOn: step.dependsOn,
        docRefs: step.docRefs,
        status: entry.status,
        completedAt: entry.completedAt || null,
        blockerNote: entry.blockerNote || null,
        blockedAt: entry.blockedAt || null,
      };
    });

  return {
    _id: assignment._id,
    project: assignment.project,
    developer: assignment.developer,
    plan: { _id: plan._id, title: plan.title, description: plan.description },
    progress: assignment.progress,
    completedAt: assignment.completedAt,
    createdAt: assignment.createdAt,
    currentStepId: steps.find((step) => step.status === STATUS.AVAILABLE)?._id || null,
    steps,
  };
}

function applyProgress(assignment) {
  assignment.progress = calculateProgress(assignment.stepStatus);
  // completedAt is set the first time progress reaches 100 (and cleared if a new
  // step is later added to the plan).
  assignment.completedAt =
    assignment.progress === 100 ? assignment.completedAt || new Date() : null;
}

async function loadAssignmentOr404(assignmentId) {
  const assignment = await Assignment.findById(assignmentId).populate(PLAN_POPULATE);
  if (!assignment) throw ApiError.notFound('Assignment not found');
  return assignment;
}

// Developers may only touch their own assignments. Someone else's → 404, so we do not
// even reveal that the assignment exists.
async function loadOwnAssignment(user, assignmentId) {
  const assignment = await loadAssignmentOr404(assignmentId);
  if (!assignment.developer.equals(user._id)) throw ApiError.notFound('Assignment not found');
  return assignment;
}

function findStepEntry(assignment, stepId) {
  const entry = assignment.stepStatus.find((item) => String(item.stepId) === String(stepId));
  if (!entry) throw ApiError.notFound('Step not found in this assignment');
  return entry;
}

const NOT_AVAILABLE_MESSAGES = {
  [STATUS.LOCKED]: 'This step is locked: finish the steps it depends on first',
  [STATUS.DONE]: 'This step is already done',
  [STATUS.BLOCKED]: 'This step is blocked: wait for your lead to resolve it',
};

function requireAvailable(entry) {
  if (entry.status !== STATUS.AVAILABLE)
    throw ApiError.conflict(NOT_AVAILABLE_MESSAGES[entry.status]);
}

// ---- Lead actions ----

async function assignPlan(lead, planId, developerId) {
  const plan = await getOwnedPlan(lead, planId);
  const project = await getOwnedProject(lead, plan.project);

  const isMember = project.members.some((id) => id.equals(developerId));
  const developer = isMember ? await User.findById(developerId) : null;
  if (!developer || developer.role !== 'developer') {
    throw ApiError.badRequest('This developer is not a member of the project');
  }

  if (await Assignment.exists({ developer: developerId, plan: plan._id })) {
    throw ApiError.conflict('This plan is already assigned to this developer');
  }

  const assignment = await Assignment.create({
    developer: developerId,
    plan: plan._id,
    project: plan.project,
    assignedBy: lead._id,
    stepStatus: initialStepStatus(plan.steps),
    progress: 0,
  });
  return toView(await assignment.populate(PLAN_POPULATE));
}

async function listPlanAssignments(lead, planId) {
  const plan = await getOwnedPlan(lead, planId);
  const assignments = await Assignment.find({ plan: plan._id })
    .populate(PLAN_POPULATE)
    .populate('developer', 'name email');
  return assignments.map(toView);
}

async function unblockStep(lead, assignmentId, stepId) {
  const assignment = await loadAssignmentOr404(assignmentId);
  await getOwnedProject(lead, assignment.project);

  const entry = findStepEntry(assignment, stepId);
  if (entry.status !== STATUS.BLOCKED) throw ApiError.conflict('This step is not blocked');

  entry.status = STATUS.AVAILABLE; // blockerNote and blockedAt are kept as history
  entry.unblockedAt = new Date();
  refreshStatuses(assignment.plan.steps, assignment.stepStatus);
  await assignment.save();
  return toView(assignment);
}

// ---- Developer actions ----

async function listMyAssignments(developer) {
  const assignments = await Assignment.find({ developer: developer._id })
    .populate(PLAN_POPULATE)
    .populate('project', 'name')
    .sort({ createdAt: -1 });
  return assignments.map(toView);
}

async function getAssignment(user, assignmentId) {
  const assignment = await loadAssignmentOr404(assignmentId);
  if (!assignment.developer.equals(user._id)) {
    // Not the developer: only the project's owner may look at it.
    await getOwnedProject(user, assignment.project);
  }
  return toView(assignment);
}

async function completeStep(developer, assignmentId, stepId) {
  const assignment = await loadOwnAssignment(developer, assignmentId);
  const entry = findStepEntry(assignment, stepId);
  requireAvailable(entry); // locked / done / blocked → 409

  entry.status = STATUS.DONE;
  entry.completedAt = new Date();

  refreshStatuses(assignment.plan.steps, assignment.stepStatus); // unlock dependents
  applyProgress(assignment);
  await assignment.save();
  return toView(assignment);
}

async function blockStep(developer, assignmentId, stepId, note) {
  const assignment = await loadOwnAssignment(developer, assignmentId);
  const entry = findStepEntry(assignment, stepId);
  requireAvailable(entry); // you can only be blocked on a step you can work on

  entry.status = STATUS.BLOCKED;
  entry.blockerNote = note;
  entry.blockedAt = new Date();
  entry.unblockedAt = null;
  await assignment.save();
  return toView(assignment);
}

module.exports = {
  assignPlan,
  listPlanAssignments,
  unblockStep,
  listMyAssignments,
  getAssignment,
  completeStep,
  blockStep,
};
