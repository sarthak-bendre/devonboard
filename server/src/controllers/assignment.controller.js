const assignmentService = require('../services/assignment.service');

async function listMine(req, res) {
  const assignments = await assignmentService.listMyAssignments(req.user);
  res.json({ success: true, data: { assignments } });
}

async function getOne(req, res) {
  const assignment = await assignmentService.getAssignment(req.user, req.params.id);
  res.json({ success: true, data: { assignment } });
}

async function complete(req, res) {
  const { id, stepId } = req.params;
  const assignment = await assignmentService.completeStep(req.user, id, stepId);
  res.json({ success: true, data: { assignment, progress: assignment.progress } });
}

async function block(req, res) {
  const { id, stepId } = req.params;
  const assignment = await assignmentService.blockStep(req.user, id, stepId, req.body.note);
  res.json({ success: true, data: { assignment } });
}

async function unblock(req, res) {
  const { id, stepId } = req.params;
  const assignment = await assignmentService.unblockStep(req.user, id, stepId);
  res.json({ success: true, data: { assignment } });
}

module.exports = { listMine, getOne, complete, block, unblock };
