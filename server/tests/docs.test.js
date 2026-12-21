// Phase 3C: docs CRUD, section splitting, keyword search and cascade delete.
const request = require('supertest');
const app = require('../src/app');
const Doc = require('../src/models/Doc');
const DocSection = require('../src/models/DocSection');
const { connectTestDB, clearTestDB, closeTestDB } = require('./helpers/db');
const { registerLead, registerDeveloper, createProject } = require('./helpers/auth');

beforeAll(connectTestDB);
afterEach(clearTestDB);
afterAll(closeTestDB);

const SETUP_GUIDE = [
  'Welcome to the team.',
  '## Install',
  '```bash',
  '# install dependencies',
  'npm install',
  '```',
  '## Run the backend locally',
  'Start MongoDB, then run npm run dev inside the server folder.',
  '## Conventions',
  'Use Prettier before every commit.',
].join('\n');

async function setup() {
  const lead = await registerLead();
  const project = await createProject(lead);
  const dev = await registerDeveloper(project.inviteCode);
  return { lead, project, dev };
}

const createDoc = (user, projectId, body) =>
  request(app).post(`/api/projects/${projectId}/docs`).set('Authorization', user.auth).send(body);

describe('creating and reading docs', () => {
  it('lets the owner create a doc and splits it into ordered sections', async () => {
    const { lead, project } = await setup();

    const res = await createDoc(lead, project._id, { title: 'Setup guide', content: SETUP_GUIDE });

    expect(res.status).toBe(201);
    expect(res.body.data.sectionCount).toBe(4);
    const sections = await DocSection.find({ doc: res.body.data.doc._id }).sort({ order: 1 });
    expect(sections.map((s) => s.heading)).toEqual([
      'Introduction',
      'Install',
      'Run the backend locally',
      'Conventions',
    ]);
  });

  it('forbids members from creating docs (403) and validates input (400)', async () => {
    const { lead, dev, project } = await setup();

    const asDev = await createDoc(dev, project._id, { title: 'Hack', content: 'x' });
    const invalid = await createDoc(lead, project._id, { title: 'A', content: '   ' });

    expect(asDev.status).toBe(403);
    expect(invalid.status).toBe(400);
    expect(invalid.body.errors.map((e) => e.field).sort()).toEqual(['content', 'title']);
  });

  it('lets members list docs (without content) and read one with its sections', async () => {
    const { lead, dev, project } = await setup();
    const { doc } = (await createDoc(lead, project._id, { title: 'Setup', content: SETUP_GUIDE }))
      .body.data;

    const list = await request(app)
      .get(`/api/projects/${project._id}/docs`)
      .set('Authorization', dev.auth);
    const one = await request(app).get(`/api/docs/${doc._id}`).set('Authorization', dev.auth);

    expect(list.status).toBe(200);
    expect(list.body.data.docs).toHaveLength(1);
    expect(list.body.data.docs[0]).not.toHaveProperty('content');
    expect(one.status).toBe(200);
    expect(one.body.data.doc.content).toBe(SETUP_GUIDE);
    expect(one.body.data.sections.map((s) => s.order)).toEqual([0, 1, 2, 3]);
  });

  it('blocks users outside the project (403) and unknown docs (404)', async () => {
    const { lead, project } = await setup();
    const stranger = await registerLead();
    const { doc } = (await createDoc(lead, project._id, { title: 'Setup', content: SETUP_GUIDE }))
      .body.data;

    const forbidden = await request(app)
      .get(`/api/docs/${doc._id}`)
      .set('Authorization', stranger.auth);
    const missing = await request(app)
      .get('/api/docs/0123456789abcdef01234567')
      .set('Authorization', lead.auth);

    expect(forbidden.status).toBe(403);
    expect(missing.status).toBe(404);
  });
});

describe('updating and deleting docs', () => {
  it('rebuilds sections when content changes, keeps them on a title-only change', async () => {
    const { lead, project } = await setup();
    const { doc } = (await createDoc(lead, project._id, { title: 'Setup', content: SETUP_GUIDE }))
      .body.data;
    const before = await DocSection.find({ doc: doc._id }).distinct('_id');

    const titleOnly = await request(app)
      .patch(`/api/docs/${doc._id}`)
      .set('Authorization', lead.auth)
      .send({ title: 'Setup guide v2' });
    const afterTitle = await DocSection.find({ doc: doc._id }).distinct('_id');

    const newContent = await request(app)
      .patch(`/api/docs/${doc._id}`)
      .set('Authorization', lead.auth)
      .send({ content: '# Docker\nRun docker compose up.' });
    const afterContent = await DocSection.find({ doc: doc._id });

    expect(titleOnly.status).toBe(200);
    expect(afterTitle.map(String)).toEqual(before.map(String));
    expect(newContent.body.data.sectionCount).toBe(1);
    expect(afterContent.map((s) => s.heading)).toEqual(['Docker']);
  });

  it('lets only the owner delete a doc, and removes its sections', async () => {
    const { lead, dev, project } = await setup();
    const { doc } = (await createDoc(lead, project._id, { title: 'Setup', content: SETUP_GUIDE }))
      .body.data;

    const asDev = await request(app).delete(`/api/docs/${doc._id}`).set('Authorization', dev.auth);
    const asOwner = await request(app)
      .delete(`/api/docs/${doc._id}`)
      .set('Authorization', lead.auth);

    expect(asDev.status).toBe(403);
    expect(asOwner.status).toBe(200);
    expect(await DocSection.countDocuments({ doc: doc._id })).toBe(0);
  });

  it('deleting a project deletes its docs and sections', async () => {
    const { lead, project } = await setup();
    await createDoc(lead, project._id, { title: 'Setup', content: SETUP_GUIDE });

    await request(app).delete(`/api/projects/${project._id}`).set('Authorization', lead.auth);

    expect(await Doc.countDocuments()).toBe(0);
    expect(await DocSection.countDocuments()).toBe(0);
  });
});

describe('GET /api/projects/:id/docs/search', () => {
  const search = (user, projectId, q) =>
    request(app)
      .get(`/api/projects/${projectId}/docs/search`)
      .query({ q })
      .set('Authorization', user.auth);

  it('finds the most relevant section, ranking heading matches first', async () => {
    const { lead, dev, project } = await setup();
    await createDoc(lead, project._id, { title: 'Setup guide', content: SETUP_GUIDE });

    const res = await search(dev, project._id, 'run backend');

    expect(res.status).toBe(200);
    expect(res.body.data.results[0]).toMatchObject({
      heading: 'Run the backend locally',
      docTitle: 'Setup guide',
    });
    expect(res.body.data.results[0].snippet).toContain('npm run dev');
  });

  it("only searches the user's own project", async () => {
    const { lead, project } = await setup();
    const otherLead = await registerLead();
    const otherProject = await createProject(otherLead, { name: 'Other' });
    await createDoc(otherLead, otherProject._id, {
      title: 'Secret',
      content: '# Deploy\nSecret deploy keys.',
    });

    const res = await search(lead, project._id, 'deploy');

    expect(res.body.data.results).toEqual([]);
  });

  it('rejects a too-short query (400) and non-members (403)', async () => {
    const { project } = await setup();
    const stranger = await registerLead();

    expect((await search(stranger, project._id, 'a')).status).toBe(400);
    expect((await search(stranger, project._id, 'deploy')).status).toBe(403);
  });
});
