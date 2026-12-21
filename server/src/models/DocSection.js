// One heading + its text, cut from a Doc by splitMarkdownIntoSections.
// Rebuilt every time the doc's content changes. Search and "Ask the docs" work on
// sections, so they return the exact relevant part instead of a whole long document.
const mongoose = require('mongoose');

const docSectionSchema = new mongoose.Schema(
  {
    doc: { type: mongoose.Schema.Types.ObjectId, ref: 'Doc', required: true },
    // Copied from the doc so a search can filter by project without a join.
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    heading: { type: String, required: true },
    body: { type: String, default: '' },
    order: { type: Number, required: true },
  },
  {
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Text index: lets MongoDB find sections by keywords ($text) and rank them by
// relevance (textScore). It ignores common words ("the", "how") and matches word
// stems ("running" finds "run"). A match in the heading counts 3x more than in the body.
docSectionSchema.index(
  { heading: 'text', body: 'text' },
  { weights: { heading: 3, body: 1 }, name: 'section_text_search' }
);
// Load a doc's sections in order quickly.
docSectionSchema.index({ doc: 1, order: 1 });

module.exports = mongoose.model('DocSection', docSectionSchema);
