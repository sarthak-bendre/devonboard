// Creates and checks JSON Web Tokens.
// The token proves "this request comes from user X with role Y" without a session store:
// it is signed with JWT_SECRET, so the client cannot change it without breaking the signature.
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const ALGORITHM = 'HS256';

function signToken(user) {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user._id.toString(), // standard "sub" claim = user id
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: ALGORITHM,
  });
}

// Throws TokenExpiredError / JsonWebTokenError when the token is invalid.
// Pinning the algorithm blocks tokens signed with a different (e.g. "none") algorithm.
function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
}

module.exports = { signToken, verifyToken };
