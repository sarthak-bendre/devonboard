const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');
const QaLog = require('../models/QaLog');
const { getOwnedProject } = require('./project.service');

async function getProjectAnalytics(projectId) {
  const projectObjectId = new mongoose.Types.ObjectId(projectId);

  const [result = {}] = await Assignment.aggregate([
    // Restrict analytics to assignments belonging to this project.
    { $match: { project: projectObjectId } },
    // Load only public developer fields; passwordHash is never part of the lookup result.
    {
      $lookup: {
        from: 'users',
        let: { developerId: '$developer' },
        pipeline: [
          { $match: { $expr: { $eq: ['$_id', '$$developerId'] } } },
          { $project: { _id: 1, name: 1, email: 1 } },
        ],
        as: 'developerLookup',
      },
    },
    // Load the plan title and step fields needed for current-step and blocker details.
    {
      $lookup: {
        from: 'plans',
        let: { planId: '$plan' },
        pipeline: [
          { $match: { $expr: { $eq: ['$_id', '$$planId'] } } },
          { $project: { _id: 1, title: 1, 'steps._id': 1, 'steps.title': 1, 'steps.order': 1 } },
        ],
        as: 'planLookup',
      },
    },
    // Convert lookup arrays into single documents for the facet calculations.
    {
      $addFields: {
        developerData: { $arrayElemAt: ['$developerLookup', 0] },
        planData: { $arrayElemAt: ['$planLookup', 0] },
        // Review fix: { $ne: ['$completedAt', null] } is TRUE when the field is missing,
        // so an assignment saved without completedAt would count as completed.
        // Checking the BSON type is safe for missing, null and date values.
        isCompleted: { $eq: [{ $type: '$completedAt' }, 'date'] },
      },
    },
    // Derive completion time, available step title, and blocked step details once per assignment.
    {
      $addFields: {
        completionHours: {
          $cond: [
            '$isCompleted',
            { $round: [{ $divide: [{ $subtract: ['$completedAt', '$createdAt'] }, 3600000] }, 1] },
            null,
          ],
        },
        currentStep: {
          $let: {
            vars: {
              availableSteps: {
                $filter: {
                  input: { $ifNull: ['$planData.steps', []] },
                  as: 'step',
                  cond: {
                    $in: [
                      '$$step._id',
                      {
                        $map: {
                          input: {
                            $filter: {
                              input: { $ifNull: ['$stepStatus', []] },
                              as: 'status',
                              cond: { $eq: ['$$status.status', 'available'] },
                            },
                          },
                          as: 'available',
                          in: '$$available.stepId',
                        },
                      },
                    ],
                  },
                },
              },
            },
            in: {
              $let: {
                vars: {
                  firstStep: {
                    $reduce: {
                      input: '$$availableSteps',
                      initialValue: null,
                      in: {
                        $cond: [
                          {
                            $or: [
                              { $eq: ['$$value', null] },
                              { $lt: ['$$this.order', '$$value.order'] },
                            ],
                          },
                          '$$this',
                          '$$value',
                        ],
                      },
                    },
                  },
                },
                in: { $ifNull: ['$$firstStep.title', null] },
              },
            },
          },
        },
        blockedSteps: {
          $map: {
            input: {
              $filter: {
                input: { $ifNull: ['$stepStatus', []] },
                as: 'status',
                cond: { $eq: ['$$status.status', 'blocked'] },
              },
            },
            as: 'blocked',
            in: {
              $let: {
                vars: {
                  planStep: {
                    $arrayElemAt: [
                      {
                        $filter: {
                          input: { $ifNull: ['$planData.steps', []] },
                          as: 'step',
                          cond: { $eq: ['$$step._id', '$$blocked.stepId'] },
                        },
                      },
                      0,
                    ],
                  },
                },
                in: {
                  stepId: '$$blocked.stepId',
                  title: '$$planStep.title',
                  note: '$$blocked.blockerNote',
                  blockedAt: '$$blocked.blockedAt',
                },
              },
            },
          },
        },
      },
    },
    // Compute overall counts and averages from the enriched assignment documents.
    {
      $facet: {
        summary: [
          // Collapse all project assignments into the requested summary metrics.
          {
            $group: {
              _id: null,
              developersAssigned: { $sum: 1 },
              completed: { $sum: { $cond: ['$isCompleted', 1, 0] } },
              averageProgress: { $avg: '$progress' },
              averageCompletionHours: { $avg: '$completionHours' },
              openBlockers: { $sum: { $size: '$blockedSteps' } },
            },
          },
          // Round averages for the API response.
          {
            $project: {
              _id: 0,
              developersAssigned: 1,
              completed: 1,
              averageProgress: { $round: ['$averageProgress', 1] },
              averageCompletionHours: { $round: ['$averageCompletionHours', 1] },
              openBlockers: 1,
            },
          },
        ],
        developers: [
          // Shape each assignment with safe developer and plan details.
          {
            $project: {
              _id: 0,
              assignmentId: '$_id',
              developerId: '$developer',
              name: '$developerData.name',
              email: '$developerData.email',
              planTitle: '$planData.title',
              progress: 1,
              currentStep: 1,
              blockedSteps: 1,
              completedAt: 1,
              completionHours: 1,
            },
          },
          // Put developers furthest behind first; review fix: tie-break by name so the
          // order is the same on every request.
          { $sort: { progress: 1, name: 1 } },
        ],
        bottlenecks: [
          // Expand each assignment's step statuses for grouping blocked steps.
          { $unwind: '$stepStatus' },
          // Keep only currently blocked statuses.
          { $match: { 'stepStatus.status': 'blocked' } },
          // Pair each blocked status with the corresponding embedded plan step.
          { $unwind: '$planData.steps' },
          // Ignore plan steps other than the one identified by stepId.
          {
            $match: {
              $expr: { $eq: ['$planData.steps._id', '$stepStatus.stepId'] },
            },
          },
          // Review fix: $push keeps no guaranteed order, so notes came back in a random
          // order (flaky test). Sorting first lists the longest-standing blocker first.
          { $sort: { 'stepStatus.blockedAt': 1, _id: 1 } },
          // Group repeated blocked instances by the step within its plan.
          {
            $group: {
              _id: {
                stepId: '$planData.steps._id',
                title: '$planData.steps.title',
                planTitle: '$planData.title',
              },
              blockedCount: { $sum: 1 },
              notes: { $push: '$stepStatus.blockerNote' },
            },
          },
          // Rank most frequently blocked steps first, with stable ordering for ties.
          { $sort: { blockedCount: -1, '_id.stepId': 1 } },
          // Return only the public bottleneck fields.
          {
            $project: {
              _id: 0,
              stepId: '$_id.stepId',
              title: '$_id.title',
              planTitle: '$_id.planTitle',
              blockedCount: 1,
              notes: 1,
            },
          },
        ],
      },
    },
  ]);

  const summary = result.summary?.[0] || {};
  return {
    summary: {
      developersAssigned: summary.developersAssigned || 0,
      completed: summary.completed || 0,
      averageProgress: summary.averageProgress ?? 0,
      averageCompletionHours: summary.averageCompletionHours ?? null,
      openBlockers: summary.openBlockers || 0,
    },
    developers: result.developers || [],
    bottlenecks: result.bottlenecks || [],
  };
}

/** Dashboard for one project: owner only. Adds the latest "Ask the docs" questions. */
async function getDashboard(user, projectId) {
  await getOwnedProject(user, projectId);

  const [analytics, recentQuestions] = await Promise.all([
    getProjectAnalytics(projectId),
    QaLog.find({ project: projectId })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('user', 'name')
      .select('question aiUsed fallbackReason createdAt user'),
  ]);

  return { ...analytics, recentQuestions };
}

module.exports = { getProjectAnalytics, getDashboard };
