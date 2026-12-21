// Phase 2C: requireRole middleware (unit test with fake req/next).
const requireRole = require('../src/middleware/requireRole');

const run = (user, ...roles) => {
  const next = jest.fn();
  requireRole(...roles)({ user }, {}, next);
  return next.mock.calls[0][0]; // undefined = allowed, ApiError = blocked
};

describe('requireRole', () => {
  it('lets an allowed role through', () => {
    expect(run({ role: 'lead' }, 'lead')).toBeUndefined();
    expect(run({ role: 'developer' }, 'lead', 'developer')).toBeUndefined();
  });

  it('blocks a wrong role with 403', () => {
    const err = run({ role: 'developer' }, 'lead');
    expect(err.statusCode).toBe(403);
    expect(err.message).toBe('This action requires role: lead');
  });

  it('returns 401 if authenticate did not run first', () => {
    expect(run(undefined, 'lead').statusCode).toBe(401);
  });
});
