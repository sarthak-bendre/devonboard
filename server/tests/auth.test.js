// Phase 2C: register / login / me against an in-memory MongoDB.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/db');

beforeAll(connectTestDB);
afterEach(clearTestDB);
afterAll(closeTestDB);

const lead = { name: 'Asha Lead', email: 'asha@example.com', password: 'password123' };
const dev = { name: 'Ravi Dev', email: 'ravi@example.com', password: 'password123' };

const registerUser = (body) => request(app).post('/api/auth/register').send(body);

async function createProjectOwnedBy(user) {
  return Project.create({ name: 'DevOnboard', owner: user._id });
}

describe('POST /api/auth/register', () => {
  it('registers a lead when no invite code is given (201, token, no password hash)', async () => {
    const res = await registerUser(lead);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({
      name: 'Asha Lead',
      email: lead.email,
      role: 'lead',
    });
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
    expect(typeof res.body.data.token).toBe('string');
  });

  it('stores a bcrypt hash, never the plain password', async () => {
    await registerUser(lead);
    const saved = await User.findOne({ email: lead.email }).select('+passwordHash');

    expect(saved.passwordHash).not.toBe(lead.password);
    expect(saved.passwordHash).toMatch(/^\$2[aby]\$10\$/);
  });

  it('registers a developer with a valid invite code and adds them to the project', async () => {
    const leadRes = await registerUser(lead);
    const owner = await User.findById(leadRes.body.data.user._id);
    const project = await createProjectOwnedBy(owner);

    const res = await registerUser({ ...dev, inviteCode: project.inviteCode.toLowerCase() });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('developer');
    const updated = await Project.findById(project._id);
    expect(updated.members.map(String)).toEqual([res.body.data.user._id]);
  });

  it('ignores a "role" sent by the client (no self-promotion)', async () => {
    const leadRes = await registerUser(lead);
    const project = await createProjectOwnedBy({ _id: leadRes.body.data.user._id });

    const res = await registerUser({ ...dev, role: 'lead', inviteCode: project.inviteCode });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('developer');
  });

  it('rejects an invite code that does not exist (400)', async () => {
    const res = await registerUser({ ...dev, inviteCode: 'ABCD-2345' });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Invalid invite code' });
    expect(await User.countDocuments()).toBe(0);
  });

  it('rejects a duplicate email, case-insensitively (409)', async () => {
    await registerUser(lead);
    const res = await registerUser({ ...lead, email: 'ASHA@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('An account with this email already exists');
  });

  it('returns 400 with field errors for invalid input', async () => {
    const res = await registerUser({ name: 'A', email: 'bad', password: '123' });

    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['email', 'name', 'password']);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => registerUser(lead));

  it('logs in with correct credentials (email is case-insensitive)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ASHA@Example.com', password: lead.password });

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(lead.email);
    expect(res.body.data.user).not.toHaveProperty('passwordHash');

    const payload = jwt.decode(res.body.data.token);
    expect(payload.sub).toBe(res.body.data.user._id);
    expect(payload.role).toBe('lead');
  });

  it('returns the same 401 message for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: lead.email, password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe('Invalid email or password');
    expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { token } = (await registerUser(lead)).body.data;

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(lead.email);
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Authentication required');
  });

  it('returns 401 for a tampered token', async () => {
    const { token } = (await registerUser(lead)).body.data;

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token.slice(0, -2)}xx`);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid token');
  });

  it('returns 401 "Session expired" for an expired token', async () => {
    const { user } = (await registerUser(lead)).body.data;
    const expired = jwt.sign({ role: 'lead' }, process.env.JWT_SECRET, {
      subject: user._id,
      expiresIn: -10,
    });

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Session expired, please log in again');
  });

  it('returns 401 when the user in the token was deleted', async () => {
    const { token, user } = (await registerUser(lead)).body.data;
    await User.deleteOne({ _id: user._id });

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('User no longer exists');
  });
});
