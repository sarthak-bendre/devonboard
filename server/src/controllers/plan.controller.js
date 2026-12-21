const planService = require('../services/plan.service');
const assignmentService = require('../services/assignment.service');

async function listForProject(req, res) {
  const plans = await planService.listPlans(req.user, req.params.id);
  res.json({ success: true, data: { plans } });
}

async function create(req, res) {
  const plan = await planService.createPlan(req.user, req.params.id, req.body);
  res.status(201).json({ success: true, data: { plan } });
}

async function getOne(req, res) {
  const plan = await planService.getPlan(req.user, req.params.id);
  res.json({ success: true, data: { plan } });
}

async function update(req, res) {
  const plan = await planService.updatePlan(req.user, req.params.id, req.body);
  res.json({ success: true, data: { plan } });
}

async function remove(req, res) {
  await planService.deletePlan(req.user, req.params.id);
  res.json({ success: true, data: null });
}

async function assign(req, res) {
  const assignment = await assignmentService.assignPlan(
    req.user,
    req.params.id,
    req.body.developerId
  );
  res.status(201).json({ success: true, data: { assignment } });
}

async function listAssignments(req, res) {
  const assignments = await assignmentService.listPlanAssignments(req.user, req.params.id);
  res.json({ success: true, data: { assignments } });
}

module.exports = { listForProject, create, getOne, update, remove, assign, listAssignments };
