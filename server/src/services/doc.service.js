// Docs and their sections. Access rules come from project.service:
// owner → read + write, member → read only, anyone else → 403.
const Doc = require('../models/Doc');
const DocSection = require('../models/DocSection');
const ApiError = require('../utils/ApiError');
const { splitMarkdownIntoSections } = require('../utils/markdownSections');
const { getAccessibleProject, getOwnedProject } = require('./project.service');

const SNIPPET_LENGTH = 300;

// Replace all sections of a doc with freshly split ones.
// Simple and always correct: no need to work out which sections changed.
async function rebuildSections(doc) {
  await DocSection.deleteMany({ doc: doc._id });
  const sections = splitMarkdownIntoSections(doc.content).map((section) => ({
    ...section,
    doc: doc._id,
    project: doc.project,
  }));
  if (sections.length > 0) await DocSection.insertMany(sections);
  return sections.length;
}

async function findDocOr404(docId) {
  const doc = await Doc.findById(docId);
  if (!doc) throw ApiError.notFound('Doc not found');
  return doc;
}

async function listDocs(user, projectId) {
  await getAccessibleProject(user, projectId);
  // The list does not need the (possibly long) content.
  return Doc.find({ project: projectId }).select('-content').sort({ updatedAt: -1 });
}

async function createDoc(user, projectId, { title, content }) {
  await getOwnedProject(user, projectId);
  const doc = await Doc.create({ project: projectId, title, content, createdBy: user._id });
  const sectionCount = await rebuildSections(doc);
  return { doc, sectionCount };
}

async function getDoc(user, docId) {
  const doc = await findDocOr404(docId);
  await getAccessibleProject(user, doc.project);
  const sections = await DocSection.find({ doc: doc._id }).sort({ order: 1 });
  return { doc, sections };
}

async function updateDoc(user, docId, data) {
  const doc = await findDocOr404(docId);
  await getOwnedProject(user, doc.project);

  const contentChanged = data.content !== undefined && data.content !== doc.content;
  Object.assign(doc, data);
  await doc.save();

  // Re-split only when the text changed; a title change keeps the same sections.
  const sectionCount = contentChanged
    ? await rebuildSections(doc)
    : await DocSection.countDocuments({ doc: doc._id });
  return { doc, sectionCount };
}

async function deleteDoc(user, docId) {
  const doc = await findDocOr404(docId);
  await getOwnedProject(user, doc.project);
  await DocSection.deleteMany({ doc: doc._id });
  await doc.deleteOne();
}

/**
 * Keyword search over one project's sections, best match first.
 * Also used by "Ask the docs" (Phase 5) to pick which sections to send to the AI.
 */
async function findRelevantSections(projectId, query, limit = 10) {
  return DocSection.find(
    { project: projectId, $text: { $search: query } },
    { score: { $meta: 'textScore' } } // include the relevance score in the result
  )
    .sort({ score: { $meta: 'textScore' } })
    .limit(limit)
    .populate('doc', 'title');
}

async function searchDocs(user, projectId, query) {
  await getAccessibleProject(user, projectId);
  const sections = await findRelevantSections(projectId, query);

  return sections.map((section) => ({
    sectionId: section._id,
    docId: section.doc._id,
    docTitle: section.doc.title,
    heading: section.heading,
    snippet:
      section.body.length > SNIPPET_LENGTH
        ? `${section.body.slice(0, SNIPPET_LENGTH)}…`
        : section.body,
    score: Number(section.get('score').toFixed(2)),
  }));
}

module.exports = {
  listDocs,
  createDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  searchDocs,
  findRelevantSections,
};
