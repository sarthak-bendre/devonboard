// Thin controllers: read the (already validated) request, call the service, send the response.
const authService = require('../services/auth.service');

async function register(req, res) {
  const { user, token } = await authService.register(req.body);
  res.status(201).json({ success: true, data: { user, token } });
}

async function login(req, res) {
  const { user, token } = await authService.login(req.body);
  res.status(200).json({ success: true, data: { user, token } });
}

// `authenticate` already loaded the user, so no extra database call is needed.
function me(req, res) {
  res.status(200).json({ success: true, data: { user: req.user } });
}

module.exports = { register, login, me };
