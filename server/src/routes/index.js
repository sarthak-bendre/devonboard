// Combines every resource router under /api (mounted in app.js).
// Each later phase adds one line here, e.g. router.use('/auth', authRoutes).
const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);

module.exports = router;
