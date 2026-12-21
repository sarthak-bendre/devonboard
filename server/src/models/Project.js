// A project owned by a lead. Developers join it with the invite code.
// Phase 2 only uses inviteCode + members (for registration); CRUD comes in Phase 3.
const mongoose = require('mongoose');
const { generateInviteCode } = require('../utils/inviteCode');

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    techStack: { type: [String], default: [] },
    repoUrl: { type: String, trim: true, default: '' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Developers who joined with the invite code.
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // Generated automatically when a project is created; unique index guarantees
    // one code can never point to two projects.
    inviteCode: { type: String, required: true, unique: true, default: generateInviteCode },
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

module.exports = mongoose.model('Project', projectSchema);
