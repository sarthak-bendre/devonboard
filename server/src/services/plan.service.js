// Plans: CRUD plus the dependency rules.
const mongoose = require('mongoose');
const Plan = require('../models/Plan');
const Doc = require('../models/Doc');
const Assignment = require('../models/Assignment');
const ApiError = require('../utils/ApiError');
const { findCycle } = require('../utils/dependencyGraph');
const { refreshStatuses, calculateProgress } = require('../utils/stepEngine');
const { getAccessibleProject, getOwnedProject } = require('./project.service');

const stepError = (index, field, message) =>
  ApiError.badRequest('Invalid plan steps', [{ field: `steps.${index}.${field}`, message }]);

/**
 * Turns the steps from the request into steps ready to save:
 *  - keeps the _id of existing steps, creates new _ids for new ones
 *  - converts dependsOn positions → step _ids
 *  - rejects: unknown step ids, out-of-range / self dependencies, cycles,
 *    and docRefs that belong to another project.
 */
async function buildSteps(inputSteps, projectId, existingSteps = []) {
  const existingIds = new Set(existingSteps.map((step) => String(step._id)));
  const seenIds = new Set();

  // 1. Give every step an id (existing or new).
  const ids = inputSteps.map((step, index) => {
    if (!step._id) return new mongoose.Types.ObjectId();
    if (!existingIds.has(step._id)) {
      throw stepError(index, '_id', 'This step does not belong to this plan');
    }
    if (seenIds.has(step._id)) throw stepError(index, '_id', 'Duplicate step id');
    seenIds.add(step._id);
    return new mongoose.Types.ObjectId(step._id);
  });

  // 2. Check dependency positions and remove duplicates.
  const dependsOnIndexes = inputSteps.map((step, index) => {
    const deps = [...new Set(step.dependsOn || [])];
    for (const dep of deps) {
      if (dep === index) throw stepError(index, 'dependsOn', 'A step cannot depend on itself');
      if (dep >= inputSteps.length) {
        throw stepError(index, 'dependsOn', `Step position ${dep} does not exist`);
      }
    }
    return deps;
  });

  // 3. Reject cycles, naming the steps involved so the lead can fix it.
  const cycle = findCycle(dependsOnIndexes);
  if (cycle) {
    const names = cycle.map((index) => `"${inputSteps[index].title}"`).join(' → ');
    throw ApiError.badRequest(`Steps depend on each other in a cycle: ${names}`, [
      { field: `steps.${cycle[0]}.dependsOn`, message: `Cycle: ${names}` },
    ]);
  }

  // 4. Every referenced doc must belong to this project.
  const docIds = [...new Set(inputSteps.flatMap((step) => step.docRefs || []))];
  if (docIds.length > 0) {
    const found = await Doc.countDocuments({ _id: { $in: docIds }, project: projectId });
    if (found !== docIds.length) {
      throw ApiError.badRequest('Some referenced docs do not exist in this project');
    }
  }

  return inputSteps.map((step, index) => ({
    _id: ids[index],
    title: step.title,
    description: step.description ?? '',
    type: step.type,
    estimatedMinutes: step.estimatedMinutes ?? 0,
    order: index,
    dependsOn: dependsOnIndexes[index].map((dep) => ids[dep]),
    docRefs: step.docRefs || [],
  }));
}

async function findPlanOr404(planId) {
  const plan = await Plan.findById(planId);
  if (!plan) throw ApiError.notFound('Plan not found');
  return plan;
}

/** Plan exists and the user owns its project. Also used by the assignment service. */
async function getOwnedPlan(user, planId) {
  const plan = await findPlanOr404(planId);
  await getOwnedProject(user, plan.project);
  return plan;
}

async function listPlans(user, projectId) {
  await getAccessibleProject(user, projectId);
  return Plan.find({ project: projectId }).sort({ createdAt: -1 });
}

async function createPlan(user, projectId, { title, description, steps }) {
  await getOwnedProject(user, projectId);
  const builtSteps = await buildSteps(steps, projectId);
  return Plan.create({
    project: projectId,
    title,
    description,
    steps: builtSteps,
    createdBy: user._id,
  });
}

async function getPlan(user, planId) {
  const plan = await findPlanOr404(planId);
  await getAccessibleProject(user, plan.project);
  return plan;
}

// After a plan changes, bring every developer's statuses and progress up to date.
async function syncAssignments(plan) {
  const assignments = await Assignment.find({ plan: plan._id });
  for (const assignment of assignments) {
    refreshStatuses(plan.steps, assignment.stepStatus);
    assignment.progress = calculateProgress(assignment.stepStatus);
    assignment.completedAt =
      assignment.progress === 100 ? assignment.completedAt || new Date() : null;
    await assignment.save();
  }
}

async function updatePlan(user, planId, data) {
  const plan = await getOwnedPlan(user, planId);

  if (data.steps) {
    const newSteps = await buildSteps(data.steps, plan.project, plan.steps);

    // Removing a step would orphan developers' progress on it (documented limitation).
    const keptIds = new Set(newSteps.map((step) => String(step._id)));
    const removesSteps = plan.steps.some((step) => !keptIds.has(String(step._id)));
    if (removesSteps && (await Assignment.exists({ plan: plan._id }))) {
      throw ApiError.conflict(
        'Steps cannot be removed from a plan that is assigned to developers. ' +
          'You can still edit or add steps.'
      );
    }
    plan.steps = newSteps;
  }
  if (data.title !== undefined) plan.title = data.title;
  if (data.description !== undefined) plan.description = data.description;

  await plan.save();
  if (data.steps) await syncAssignments(plan);
  return plan;
}

async function deletePlan(user, planId) {
  const plan = await getOwnedPlan(user, planId);
  await Assignment.deleteMany({ plan: plan._id });
  await plan.deleteOne();
}

module.exports = { getOwnedPlan, listPlans, createPlan, getPlan, updatePlan, deletePlan };
