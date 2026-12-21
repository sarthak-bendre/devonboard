// Combines every resource router under /api (mounted in app.js).
// Each later phase adds one line here, e.g. router.use('/auth', authRoutes).
const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const projectRoutes = require('./project.routes');
const { projectDocsRouter, docsRouter } = require('./doc.routes');
const { projectPlansRouter, plansRouter } = require('./plan.routes');
const assignmentRoutes = require('./assignment.routes');
const aiRoutes = require('./ai.routes');
const analyticsRoutes = require('./analytics.routes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
// More specific path first, so /projects/:id/docs requests don't pass through the
// project router (and its authenticate) before reaching the docs router.
router.use('/projects/:id/docs', projectDocsRouter);
router.use('/projects/:id/plans', projectPlansRouter);
router.use('/projects/:id/ask', aiRoutes);
router.use('/projects', projectRoutes);
router.use('/docs', docsRouter);
router.use('/plans', plansRouter);
router.use('/assignments', assignmentRoutes);
router.use('/analytics', analyticsRoutes);

module.exports = router;
