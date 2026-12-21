// Combines every resource router under /api (mounted in app.js).
// Each later phase adds one line here, e.g. router.use('/auth', authRoutes).
const express = require('express');
const healthRoutes = require('./health.routes');

const router = express.Router();

router.use('/health', healthRoutes);

module.exports = router;
