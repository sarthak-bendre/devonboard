const docService = require('../services/doc.service');

async function listForProject(req, res) {
  const docs = await docService.listDocs(req.user, req.params.id);
  res.json({ success: true, data: { docs } });
}

async function create(req, res) {
  const result = await docService.createDoc(req.user, req.params.id, req.body);
  res.status(201).json({ success: true, data: result });
}

async function search(req, res) {
  const results = await docService.searchDocs(req.user, req.params.id, req.query.q);
  res.json({ success: true, data: { query: req.query.q, results } });
}

async function getOne(req, res) {
  const result = await docService.getDoc(req.user, req.params.id);
  res.json({ success: true, data: result });
}

async function update(req, res) {
  const result = await docService.updateDoc(req.user, req.params.id, req.body);
  res.json({ success: true, data: result });
}

async function remove(req, res) {
  await docService.deleteDoc(req.user, req.params.id);
  res.json({ success: true, data: null });
}

module.exports = { listForProject, create, search, getOne, update, remove };
