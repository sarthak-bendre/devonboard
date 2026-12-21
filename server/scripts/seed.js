// Loads demo data into the database from server/.env (MONGODB_URI):
//   npm run seed
//
// Creates one lead, five developers at different stages, a project with three docs,
// a six-step plan with dependencies, blocked steps and a few "Ask the docs" logs.
// Safe to run again: it first deletes only the previous demo data (emails ending in
// @demo.devonboard.dev and everything belonging to their projects).
//
// At the end it prints the numbers the analytics dashboard SHOULD show, calculated
// here in plain JavaScript, independently of the aggregation pipeline.
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Doc = require('../src/models/Doc');
const DocSection = require('../src/models/DocSection');
const Plan = require('../src/models/Plan');
const Assignment = require('../src/models/Assignment');
const QaLog = require('../src/models/QaLog');
const { splitMarkdownIntoSections } = require('../src/utils/markdownSections');
const {
  STATUS,
  initialStepStatus,
  refreshStatuses,
  calculateProgress,
} = require('../src/utils/stepEngine');

const DEMO_EMAIL = /@demo\.devonboard\.dev$/;
const PASSWORD = 'Password123!';
const HOUR = 60 * 60 * 1000;
const NOW = Date.now();
const hoursAgo = (hours) => new Date(NOW - hours * HOUR);

// ---------- demo content ----------

const DOCS = [
  {
    title: 'Setup guide',
    content: `Welcome to the Payments API team! Follow these steps on your first day.

## Install the tools
Install Node.js 20 or later, Git and VS Code. Check with:
\`\`\`bash
node -v
git --version
\`\`\`

## Configure environment variables
Copy \`.env.example\` to \`.env\` inside the server folder. Ask your lead for the
JWT_SECRET value; never commit the .env file.

## Run the backend locally
\`\`\`bash
# from the server folder
npm install
npm run dev
\`\`\`
The API starts on http://localhost:5000. If MongoDB times out, make sure your IP address
is in the Atlas Network Access list.

## Run the tests
Run \`npm test\`. Tests use an in-memory MongoDB, so they never touch real data.`,
  },
  {
    title: 'Architecture overview',
    content: `## Layers
Requests flow through routes → middleware → controllers → services → models.
Only services talk to the database.

## Payments flow
A checkout creates a PaymentIntent, then a webhook confirms it. Webhooks are verified
with a signing secret before anything is written to the database.

## Error handling
Services throw ApiError; one central error handler turns every error into JSON.`,
  },
  {
    title: 'Coding conventions',
    content: `## Code style
Run \`npm run lint\` and \`npm run format\` before every commit.

## Git workflow
Create a branch per feature, e.g. \`feat/refund-endpoint\`. Open a pull request and ask
for one review. Use conventional commit messages like \`fix(payments): handle timeout\`.`,
  },
];

// dependsOn uses positions in this array.
const STEPS = [
  { title: 'Install Node.js, Git and VS Code', type: 'setup', estimatedMinutes: 30, dependsOn: [] },
  {
    title: 'Clone the repo and configure .env',
    type: 'setup',
    estimatedMinutes: 20,
    dependsOn: [0],
  },
  {
    title: 'Read the architecture overview',
    type: 'reading',
    estimatedMinutes: 25,
    dependsOn: [],
    doc: 'Architecture overview',
  },
  {
    title: 'Run the backend locally',
    type: 'task',
    estimatedMinutes: 40,
    dependsOn: [1],
    doc: 'Setup guide',
  },
  { title: 'Run the test suite', type: 'task', estimatedMinutes: 20, dependsOn: [3] },
  {
    title: 'Fix a starter issue and open a PR',
    type: 'task',
    estimatedMinutes: 120,
    dependsOn: [2, 4],
    doc: 'Coding conventions',
  },
];

// Each developer: which steps are done (in order), and optionally one blocked step.
const DEVELOPERS = [
  { name: 'Priya Sharma', assignedHoursAgo: 120, done: [0, 1, 2, 3, 4, 5], finishedAfterHours: 72 },
  { name: 'Arjun Mehta', assignedHoursAgo: 96, done: [0, 2, 1, 3, 4, 5], finishedAfterHours: 30 },
  {
    name: 'Neha Kulkarni',
    assignedHoursAgo: 72,
    done: [0, 1, 2],
    blocked: { step: 3, note: 'MongoDB connection times out. Is my IP in the Atlas list?' },
  },
  {
    name: 'Sneha Patil',
    assignedHoursAgo: 48,
    done: [0, 2, 1],
    blocked: { step: 3, note: 'npm run dev fails: port 5000 is already in use.' },
  },
  {
    name: 'Rahul Desai',
    assignedHoursAgo: 24,
    done: [0],
    blocked: { step: 1, note: 'Where do I get the JWT_SECRET value?' },
  },
];

const QUESTIONS = [
  { dev: 2, question: 'How do I run the backend locally?', aiUsed: false },
  { dev: 4, question: 'Where do I get the JWT secret?', aiUsed: false },
  { dev: 3, question: 'How are webhooks verified?', aiUsed: false },
];

// ---------- helpers ----------

const emailFor = (name) => `${name.split(' ')[0].toLowerCase()}@demo.devonboard.dev`;

async function removePreviousDemo() {
  const demoUsers = await User.find({ email: DEMO_EMAIL }).select('_id');
  const userIds = demoUsers.map((user) => user._id);
  const projectIds = (await Project.find({ owner: { $in: userIds } }).select('_id')).map(
    (p) => p._id
  );
  const byProject = { project: { $in: projectIds } };

  await Promise.all([
    Assignment.deleteMany(byProject),
    Plan.deleteMany(byProject),
    DocSection.deleteMany(byProject),
    Doc.deleteMany(byProject),
    QaLog.deleteMany(byProject),
  ]);
  await Project.deleteMany({ _id: { $in: projectIds } });
  await User.deleteMany({ _id: { $in: userIds } });
  return { users: userIds.length, projects: projectIds.length };
}

/** Builds stepStatus exactly as the real engine would after these actions. */
function simulateProgress(steps, dev, assignedAt) {
  const stepStatus = initialStepStatus(steps);
  const span = (dev.finishedAfterHours ?? dev.assignedHoursAgo * 0.8) * HOUR;

  dev.done.forEach((position, i) => {
    const entry = stepStatus.find((s) => s.stepId.equals(steps[position]._id));
    if (entry.status !== STATUS.AVAILABLE) {
      throw new Error(`Seed data error: ${dev.name} cannot complete "${steps[position].title}"`);
    }
    entry.status = STATUS.DONE;
    entry.completedAt = new Date(assignedAt.getTime() + ((i + 1) / dev.done.length) * span);
    refreshStatuses(steps, stepStatus);
  });

  if (dev.blocked) {
    const entry = stepStatus.find((s) => s.stepId.equals(steps[dev.blocked.step]._id));
    if (entry.status !== STATUS.AVAILABLE) {
      throw new Error(`Seed data error: ${dev.name} cannot block a non-available step`);
    }
    entry.status = STATUS.BLOCKED;
    entry.blockerNote = dev.blocked.note;
    entry.blockedAt = hoursAgo(Math.min(6, dev.assignedHoursAgo / 2));
  }

  const progress = calculateProgress(stepStatus);
  const completedAt =
    progress === 100 ? new Date(assignedAt.getTime() + dev.finishedAfterHours * HOUR) : null;
  return { stepStatus, progress, completedAt };
}

function printExpected(developers, steps) {
  console.log('\nExpected analytics for the demo project (compare with the API):\n');
  console.table(
    developers.map((d) => ({
      developer: d.name,
      progress: d.progress,
      currentStep: d.currentStep ?? '-',
      blockedSteps: d.blockedTitles.join(', ') || '-',
      completedInHours: d.completedInHours ?? '-',
    }))
  );

  const blockedCounts = {};
  developers.forEach((d) =>
    d.blockedTitles.forEach((title) => {
      blockedCounts[title] = (blockedCounts[title] || 0) + 1;
    })
  );
  console.log('Bottleneck steps (developers currently blocked):');
  console.table(
    Object.entries(blockedCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([step, blocked]) => ({ step, blocked }))
  );

  const finished = developers.filter((d) => d.completedInHours !== null);
  const avgHours = finished.reduce((sum, d) => sum + d.completedInHours, 0) / finished.length;
  const avgProgress = developers.reduce((sum, d) => sum + d.progress, 0) / developers.length;
  console.log('Summary:');
  console.table({
    developersAssigned: developers.length,
    completed: finished.length,
    averageProgress: Number(avgProgress.toFixed(1)),
    averageCompletionHours: Number(avgHours.toFixed(1)),
    openBlockers: Object.values(blockedCounts).reduce((a, b) => a + b, 0),
    totalSteps: steps.length,
  });
}

// ---------- main ----------

async function seed() {
  if (env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    throw new Error('Refusing to seed in production. Pass --force if you really mean it.');
  }

  await connectDB();
  const removed = await removePreviousDemo();
  console.log(`Removed previous demo data: ${removed.users} users, ${removed.projects} projects`);

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const lead = await User.create({
    name: 'Anita Rao',
    email: 'lead@demo.devonboard.dev',
    passwordHash,
    role: 'lead',
  });
  const devUsers = await User.insertMany(
    DEVELOPERS.map((d) => ({
      name: d.name,
      email: emailFor(d.name),
      passwordHash,
      role: 'developer',
    }))
  );

  const project = await Project.create({
    name: 'Payments API',
    description: 'Node.js service that handles checkouts, refunds and payment webhooks.',
    techStack: ['Node.js', 'Express', 'MongoDB', 'React'],
    repoUrl: 'https://github.com/example/payments-api',
    owner: lead._id,
    members: devUsers.map((u) => u._id),
  });

  const docsByTitle = {};
  for (const { title, content } of DOCS) {
    const doc = await Doc.create({ project: project._id, title, content, createdBy: lead._id });
    await DocSection.insertMany(
      splitMarkdownIntoSections(content).map((s) => ({ ...s, doc: doc._id, project: project._id }))
    );
    docsByTitle[title] = doc;
  }

  const stepIds = STEPS.map(() => new mongoose.Types.ObjectId());
  const steps = STEPS.map((step, i) => ({
    _id: stepIds[i],
    title: step.title,
    type: step.type,
    estimatedMinutes: step.estimatedMinutes,
    order: i,
    dependsOn: step.dependsOn.map((dep) => stepIds[dep]),
    docRefs: step.doc ? [docsByTitle[step.doc]._id] : [],
  }));
  const plan = await Plan.create({
    project: project._id,
    title: 'Backend onboarding',
    description: 'Everything a new backend developer needs in the first week.',
    steps,
    createdBy: lead._id,
  });

  const expected = [];
  for (const [i, dev] of DEVELOPERS.entries()) {
    const assignedAt = hoursAgo(dev.assignedHoursAgo);
    const { stepStatus, progress, completedAt } = simulateProgress(plan.steps, dev, assignedAt);
    const assignment = await Assignment.create({
      developer: devUsers[i]._id,
      plan: plan._id,
      project: project._id,
      assignedBy: lead._id,
      stepStatus,
      progress,
      completedAt,
    });
    // Mongoose sets createdAt to "now" on create; backdate it to the assignment time.
    await Assignment.collection.updateOne(
      { _id: assignment._id },
      { $set: { createdAt: assignedAt } }
    );

    const statusOf = (step) => stepStatus.find((s) => s.stepId.equals(step._id)).status;
    expected.push({
      name: dev.name,
      progress,
      currentStep: plan.steps.find((step) => statusOf(step) === STATUS.AVAILABLE)?.title,
      blockedTitles: plan.steps
        .filter((step) => statusOf(step) === STATUS.BLOCKED)
        .map((s) => s.title),
      completedInHours: completedAt ? (completedAt - assignedAt) / HOUR : null,
    });
  }

  await QaLog.insertMany(
    QUESTIONS.map((q) => ({
      user: devUsers[q.dev]._id,
      project: project._id,
      question: q.question,
      answer: null,
      aiUsed: q.aiUsed,
      fallbackReason: 'ai_not_configured',
    }))
  );

  console.log(
    `\nSeeded project "${project.name}" (id ${project._id}), invite code ${project.inviteCode}`
  );
  console.log(`Plan "${plan.title}" (id ${plan._id}) with ${steps.length} steps\n`);
  console.log(`Log in with password "${PASSWORD}":`);
  console.table([lead, ...devUsers].map((u) => ({ name: u.name, email: u.email, role: u.role })));

  printExpected(expected, steps);
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
