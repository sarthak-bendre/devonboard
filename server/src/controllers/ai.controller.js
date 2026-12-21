const aiService = require('../services/ai.service');

async function ask(req, res) {
  const result = await aiService.askDocs(req.user, req.params.id, req.body.question);
  res.json({ success: true, data: result });
}

module.exports = { ask };
