// Phase 3A: project CRUD, invite codes and access rules.
const request = require('supertest');
const app = require('../src/app');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/db');
const { registerLead, registerDeveloper, createProject } = require('./helpers/auth');

beforeAll(connectTestDB);
afterEach(clearTestDB);
afterAll(closeTestDB);

const NON_EXISTENT_ID = '0123456789abcdef01234567';

// A lead with one project and one developer who joined it.
async function setup() {
  const lead = await registerLead();
  const project = await createProject(lead, {
    description: 'Onboarding platform',
    techStack: ['React', 'Node.js'],
    repoUrl: 'https://github.com/example/devonboard',
  });
  const dev = await registerDeveloper(project.inviteCode);
  return { lead, project, dev };
}

describe('POST /api/projects', () => {
  it('lets a lead create a project with an invite code', async () => {
    const { project, lead } = await setup();

    expect(project).toMatchObject({
      name: 'DevOnboard',
      techStack: ['React', 'Node.js'],
      owner: lead.user._id,
    });
    expect(project.inviteCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });

  it('forbids developers from creating projects (403)', async () => {
    const { dev } = await setup();
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', dev.auth)
      .send({ name: 'Nope' });

    expect(res.status).toBe(403);
  });

  it('requires login (401) and valid input (400)', async () => {
    const lead = await registerLead();

    const noAuth = await request(app).post('/api/projects').send({ name: 'X project' });
    const bad = await request(app)
      .post('/api/projects')
      .set('Authorization', lead.auth)
      .send({ name: '', repoUrl: 'javascript:alert(1)' });

    expect(noAuth.status).toBe(401);
    expect(bad.status).toBe(400);
    expect(bad.body.errors.map((e) => e.field).sort()).toEqual(['name', 'repoUrl']);
  });
});

describe('GET /api/projects', () => {
  it('shows a lead only their own projects, and a developer only joined ones', async () => {
    const { lead, dev, project } = await setup();
    const otherLead = await registerLead();
    await createProject(otherLead, { name: 'Other project' });

    const leadRes = await request(app).get('/api/projects').set('Authorization', lead.auth);
    const devRes = await request(app).get('/api/projects').set('Authorization', dev.auth);

    expect(leadRes.body.data.projects.map((p) => p._id)).toEqual([project._id]);
    expect(devRes.body.data.projects.map((p) => p._id)).toEqual([project._id]);
    expect(devRes.body.data.projects[0]).not.toHaveProperty('inviteCode');
  });
});

describe('GET /api/projects/:id', () => {
  it('returns the project with owner and member names; invite code only for the owner', async () => {
    const { lead, dev, project } = await setup();

    const ownerView = await request(app)
      .get(`/api/projects/${project._id}`)
      .set('Authorization', lead.auth);
    const memberView = await request(app)
      .get(`/api/projects/${project._id}`)
      .set('Authorization', dev.auth);

    expect(ownerView.status).toBe(200);
    expect(ownerView.body.data.project.inviteCode).toBe(project.inviteCode);
    expect(ownerView.body.data.project.owner.name).toBe(lead.user.name);
    expect(ownerView.body.data.project.members[0].email).toBe(dev.user.email);
    expect(memberView.status).toBe(200);
    expect(memberView.body.data.project).not.toHaveProperty('inviteCode');
  });

  it('returns 403 for a non-member, 404 for an unknown id, 400 for a malformed id', async () => {
    const { project } = await setup();
    const stranger = await registerLead();

    const forbidden = await request(app)
      .get(`/api/projects/${project._id}`)
      .set('Authorization', stranger.auth);
    const missing = await request(app)
      .get(`/api/projects/${NON_EXISTENT_ID}`)
      .set('Authorization', stranger.auth);
    const malformed = await request(app)
      .get('/api/projects/not-an-id')
      .set('Authorization', stranger.auth);

    expect(forbidden.status).toBe(403);
    expect(missing.status).toBe(404);
    expect(malformed.status).toBe(400);
  });
});

describe('PATCH and DELETE /api/projects/:id', () => {
  it('lets the owner update; members and other leads get 403; empty body gets 400', async () => {
    const { lead, dev, project } = await setup();
    const otherLead = await registerLead();
    const url = `/api/projects/${project._id}`;

    const ok = await request(app)
      .patch(url)
      .set('Authorization', lead.auth)
      .send({ name: 'Renamed' });
    const asMember = await request(app)
      .patch(url)
      .set('Authorization', dev.auth)
      .send({ name: 'Hack' });
    const asOtherLead = await request(app)
      .patch(url)
      .set('Authorization', otherLead.auth)
      .send({ name: 'Hack' });
    const empty = await request(app).patch(url).set('Authorization', lead.auth).send({});

    expect(ok.status).toBe(200);
    expect(ok.body.data.project.name).toBe('Renamed');
    expect(asMember.status).toBe(403);
    expect(asOtherLead.status).toBe(403);
    expect(empty.status).toBe(400);
  });

  it('lets only the owner delete', async () => {
    const { lead, dev, project } = await setup();
    const url = `/api/projects/${project._id}`;

    expect((await request(app).delete(url).set('Authorization', dev.auth)).status).toBe(403);
    expect((await request(app).delete(url).set('Authorization', lead.auth)).status).toBe(200);
    expect((await request(app).get(url).set('Authorization', lead.auth)).status).toBe(404);
  });
});

describe('POST /api/projects/:id/invite/regenerate', () => {
  it('issues a new code and the old code stops working', async () => {
    const { lead, project } = await setup();

    const res = await request(app)
      .post(`/api/projects/${project._id}/invite/regenerate`)
      .set('Authorization', lead.auth);
    const withOldCode = await request(app).post('/api/auth/register').send({
      name: 'Late Dev',
      email: 'late@example.com',
      password: 'password123',
      inviteCode: project.inviteCode,
    });

    expect(res.status).toBe(200);
    expect(res.body.data.project.inviteCode).not.toBe(project.inviteCode);
    expect(withOldCode.status).toBe(400);
  });
});
