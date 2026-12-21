// One developer following one plan. The plan stays a reusable template; each
// developer's progress lives here, as one status entry per plan step.
const mongoose = require('mongoose');
const { STATUS } = require('../utils/stepEngine');

const stepStatusSchema = new mongoose.Schema(
  {
    stepId: { type: mongoose.Schema.Types.ObjectId, required: true },
    status: { type: String, enum: Object.values(STATUS), required: true },
    completedAt: { type: Date, default: null },
    blockerNote: { type: String, trim: true, maxlength: 500, default: null },
    blockedAt: { type: Date, default: null },
    unblockedAt: { type: Date, default: null },
  },
  { _id: false } // identified by stepId; no separate _id needed
);

const assignmentSchema = new mongoose.Schema(
  {
    developer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    stepStatus: { type: [stepStatusSchema], default: [] },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    completedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    // If two requests load the same assignment and both save, the second save fails
    // with a VersionError (→ 409) instead of silently overwriting the first one.
    optimisticConcurrency: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// A developer can be assigned the same plan only once (enforced by the database).
assignmentSchema.index({ developer: 1, plan: 1 }, { unique: true });

module.exports = mongoose.model('Assignment', assignmentSchema);
