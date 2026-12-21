// A person using DevOnboard: either a lead (creates projects, docs, plans) or a
// developer (joins a project with an invite code and follows a plan).
const mongoose = require('mongoose');

const ROLES = Object.freeze({ LEAD: 'lead', DEVELOPER: 'developer' });

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    // unique creates a unique index: the database itself refuses a second account
    // with the same email, even if two requests race each other.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select: false → never loaded unless a query asks for it with .select('+passwordHash'),
    // so it cannot leak into a response by accident.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), required: true },
  },
  {
    timestamps: true, // adds createdAt and updatedAt
    toJSON: {
      // Runs whenever a user is sent with res.json(): strip internal fields.
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const User = mongoose.model('User', userSchema);

module.exports = User;
module.exports.ROLES = ROLES;
