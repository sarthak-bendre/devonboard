// Every "Ask the docs" question, with what was answered and which sections were used.
// Useful for the lead (what do new joiners ask?) and for debugging AI answers.
const mongoose = require('mongoose');

// A snapshot of each source: sections are rebuilt when a doc is edited, so storing
// only their ids would leave broken references in old logs.
const sourceSchema = new mongoose.Schema(
  {
    sectionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    docId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doc', required: true },
    docTitle: { type: String, required: true },
    heading: { type: String, required: true },
  },
  { _id: false }
);

const qaLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    question: { type: String, required: true, trim: true, maxlength: 500 },
    answer: { type: String, default: null }, // null when the fallback was used
    sources: { type: [sourceSchema], default: [] },
    aiUsed: { type: Boolean, required: true },
    // Why no AI answer was given: no_matching_docs | ai_not_configured | ai_unavailable
    fallbackReason: { type: String, default: null },
  },
  { timestamps: true }
);

qaLogSchema.index({ project: 1, createdAt: -1 });

module.exports = mongoose.model('QaLog', qaLogSchema);
