const projectService = require('../services/project.service');

async function list(req, res) {
  const projects = await projectService.listProjects(req.user);
  res.json({ success: true, data: { projects } });
}

async function create(req, res) {
  const project = await projectService.createProject(req.user, req.body);
  res.status(201).json({ success: true, data: { project } });
}

async function getOne(req, res) {
  const project = await projectService.getProject(req.user, req.params.id);
  res.json({ success: true, data: { project } });
}

async function update(req, res) {
  const project = await projectService.updateProject(req.user, req.params.id, req.body);
  res.json({ success: true, data: { project } });
}

async function remove(req, res) {
  await projectService.deleteProject(req.user, req.params.id);
  res.json({ success: true, data: null });
}

async function regenerateInvite(req, res) {
  const project = await projectService.regenerateInviteCode(req.user, req.params.id);
  res.json({ success: true, data: { project } });
}

module.exports = { list, create, getOne, update, remove, regenerateInvite };
