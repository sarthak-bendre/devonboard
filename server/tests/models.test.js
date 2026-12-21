// Phase 2A: User and Project schema rules, checked against a real (in-memory) MongoDB.
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/db');

beforeAll(connectTestDB);
afterEach(clearTestDB);
afterAll(closeTestDB);

const validUser = {
  name: 'Asha Lead',
  email: 'Asha@Example.com',
  passwordHash: 'hashed-value',
  role: 'lead',
};

describe('User model', () => {
  it('lowercases the email and never returns passwordHash in JSON', async () => {
    const user = await User.create(validUser);
    const json = user.toJSON();

    expect(json.email).toBe('asha@example.com');
    expect(json).not.toHaveProperty('passwordHash');
    expect(json).not.toHaveProperty('__v');
  });

  it('does not load passwordHash unless explicitly selected', async () => {
    await User.create(validUser);

    const normal = await User.findOne({ email: 'asha@example.com' });
    const withHash = await User.findOne({ email: 'asha@example.com' }).select('+passwordHash');

    expect(normal.passwordHash).toBeUndefined();
    expect(withHash.passwordHash).toBe('hashed-value');
  });

  it('rejects a role outside lead/developer', async () => {
    await expect(User.create({ ...validUser, role: 'admin' })).rejects.toThrow(
      mongoose.Error.ValidationError
    );
  });

  it('rejects a duplicate email (case-insensitive) with error code 11000', async () => {
    await User.create(validUser);

    await expect(User.create({ ...validUser, email: 'ASHA@example.com' })).rejects.toMatchObject({
      code: 11000,
    });
  });
});

describe('Project model', () => {
  it('generates a readable invite code like ABCD-2345', async () => {
    const owner = await User.create(validUser);
    const project = await Project.create({ name: 'DevOnboard', owner: owner._id });

    expect(project.inviteCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(project.members).toEqual([]);
  });
});
