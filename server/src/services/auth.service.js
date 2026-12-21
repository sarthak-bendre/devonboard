// Business logic for accounts. Controllers call these functions; only this layer talks
// to the database for auth.
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../utils/jwt');

const { ROLES } = User;
const SALT_ROUNDS = 10;

// Used when the email does not exist, so a login for an unknown email takes the same
// time as a wrong password. Otherwise response time would reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', SALT_ROUNDS);

/**
 * Registers a user. The role is decided HERE, never by the client:
 *   no invite code    → lead (will own their own projects)
 *   valid invite code → developer, added to that project's members
 */
async function register({ name, email, password, inviteCode }) {
  let project = null;
  if (inviteCode) {
    project = await Project.findOne({ inviteCode });
    if (!project) throw ApiError.badRequest('Invalid invite code');
  }

  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  // If two requests race past the check above, the unique index on email still
  // rejects the second one (error 11000 → 409 in errorHandler).
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: project ? ROLES.DEVELOPER : ROLES.LEAD,
  });

  if (project) {
    // $addToSet only adds the id if it is not already in the array.
    await Project.updateOne({ _id: project._id }, { $addToSet: { members: user._id } });
  }

  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');

  const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  // Same message for "no such email" and "wrong password": do not reveal which emails exist.
  if (!user || !passwordMatches) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  return { user, token: signToken(user) };
}

module.exports = { register, login };
