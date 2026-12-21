// Project business logic + the access checks every project-scoped feature reuses.
//
// Access rules:
//   owner (the lead who created it) → full access, sees the invite code
//   member (developer who joined)   → read-only, does NOT see the invite code
//   anyone else                     → 403
const Project = require('../models/Project');
const Doc = require('../models/Doc');
const DocSection = require('../models/DocSection');
const Plan = require('../models/Plan');
const Assignment = require('../models/Assignment');
const QaLog = require('../models/QaLog');
const ApiError = require('../utils/ApiError');
const { generateInviteCode } = require('../utils/inviteCode');

const isOwner = (project, user) => project.owner.equals(user._id);
// ObjectIds are objects: compare with .equals(), never === (that compares references).
const isMember = (project, user) => project.members.some((id) => id.equals(user._id));

async function findProjectOr404(projectId) {
  const project = await Project.findById(projectId);
  if (!project) throw ApiError.notFound('Project not found');
  return project;
}

/** Owner or member may continue; used for every "read" route (docs, search, ask...). */
async function getAccessibleProject(user, projectId) {
  const project = await findProjectOr404(projectId);
  if (!isOwner(project, user) && !isMember(project, user)) {
    throw ApiError.forbidden('You are not a member of this project');
  }
  return project;
}

/** Only the owner may continue; used for every "write" route. */
async function getOwnedProject(user, projectId) {
  const project = await findProjectOr404(projectId);
  if (!isOwner(project, user)) {
    throw ApiError.forbidden('Only the project owner can do this');
  }
  return project;
}

// Members must not see (and share) the invite code; only the owner controls who joins.
function toView(project, user) {
  const json = project.toJSON();
  if (!isOwner(project, user)) delete json.inviteCode;
  return json;
}

async function listProjects(user) {
  const filter = user.role === 'lead' ? { owner: user._id } : { members: user._id };
  const projects = await Project.find(filter).sort({ createdAt: -1 });
  return projects.map((project) => toView(project, user));
}

async function createProject(user, data) {
  const project = await Project.create({ ...data, owner: user._id });
  return toView(project, user);
}

async function getProject(user, projectId) {
  const project = await getAccessibleProject(user, projectId);
  // Replace ids with names so the UI can show "Owner: Asha" and the member list.
  await project.populate([
    { path: 'owner', select: 'name email' },
    { path: 'members', select: 'name email' },
  ]);
  const json = project.toJSON();
  if (!project.owner._id.equals(user._id)) delete json.inviteCode;
  return json;
}

async function updateProject(user, projectId, data) {
  const project = await getOwnedProject(user, projectId);
  Object.assign(project, data);
  await project.save(); // save() runs schema validation again
  return toView(project, user);
}

async function deleteProject(user, projectId) {
  const project = await getOwnedProject(user, projectId);
  // Remove everything that belongs to the project, so nothing is left orphaned.
  await Assignment.deleteMany({ project: project._id });
  await Plan.deleteMany({ project: project._id });
  await DocSection.deleteMany({ project: project._id });
  await Doc.deleteMany({ project: project._id });
  await QaLog.deleteMany({ project: project._id });
  await project.deleteOne();
}

async function regenerateInviteCode(user, projectId) {
  const project = await getOwnedProject(user, projectId);
  project.inviteCode = generateInviteCode(); // the old code stops working immediately
  await project.save();
  return toView(project, user);
}

module.exports = {
  getAccessibleProject,
  getOwnedProject,
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  regenerateInviteCode,
};
