// An onboarding plan: a reusable, ordered checklist for one project.
// Steps are EMBEDDED (stored inside the plan document) because they are always read
// together with their plan: one query instead of two.
const mongoose = require('mongoose');

const STEP_TYPES = ['setup', 'reading', 'task'];

const stepSchema = new mongoose.Schema({
  // Mongoose gives every embedded step its own _id automatically.
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  type: { type: String, enum: STEP_TYPES, required: true },
  estimatedMinutes: { type: Number, min: 0, max: 10000, default: 0 },
  order: { type: Number, required: true },
  // _ids of other steps in this same plan that must be done first.
  dependsOn: [{ type: mongoose.Schema.Types.ObjectId }],
  // Docs to read for this step.
  docRefs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Doc' }],
});

const planSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    steps: { type: [stepSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('Plan', planSchema);
module.exports.STEP_TYPES = STEP_TYPES;
