# DevOnboard

**AI-assisted developer onboarding for software teams, built with the MERN stack.**

A team lead writes the project's docs once and turns them into an onboarding plan: ordered
steps with dependencies and linked docs. New developers work through the plan step by step,
report blockers instead of staying stuck, and ask questions that are answered **only from the
team's own docs**, with citations. The lead sees everyone's progress, open blockers, the steps
that block people most often, and the questions developers asked.

Built by Sarthak Bendre for the Frigga Cloud Software Developer Intern assessment.

---

## Demo

![DevOnboard demo: lead dashboard, docs, plan editor, a developer completing and blocking steps, Ask the docs](docs/demo/devonboard-demo.gif)

▶ **[Watch the full 3-minute demo with captions (MP4)](docs/demo/devonboard-demo.mp4)**. The
preview above plays it at 4× speed.

What the demo shows:

1. A developer opens an invite link; the code decides their role and project.
2. The lead's dashboard: progress, completion time, blockers, bottlenecks and recent
   questions. The lead resolves Neha's blocker.
3. Doc search and the Markdown editor with live preview.
4. The plan editor rejecting a circular dependency.
5. Neha completes a step, which unlocks the next one. She then reports a blocker on it.
6. "Ask the docs", with the doc sections it used, and an honest "no matching docs".
7. The lead's dashboard updated with Neha's progress, blocker and questions.

The demo was recorded with Playwright against the seed data. No Gemini key was set, so "Ask
the docs" shows the built-in fallback (the matching sections) instead of an AI answer.

| Lead dashboard                                         | Plan editor: cycle detected                        |
| ------------------------------------------------------ | -------------------------------------------------- |
| ![Lead dashboard](docs/screenshots/lead-dashboard.png) | ![Plan editor](docs/screenshots/plan-editor.png)   |
| **Developer's plan**                                   | **Ask the docs**                                   |
| ![Developer plan](docs/screenshots/developer-plan.png) | ![Ask the docs](docs/screenshots/ask-the-docs.png) |

---

## Contents

- [Demo](#demo)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started (Windows)](#getting-started-windows)
- [Environment variables](#environment-variables)
- [Demo accounts](#demo-accounts)
- [API reference](#api-reference)
- [Testing](#testing)
- [Security](#security)
- [How I used Code0](#how-i-used-code0)
- [Known limitations](#known-limitations)

---

## Features

### Team lead

- **Projects with invite codes.** Each project has a code (`XXXX-XXXX`, no look-alike
  characters such as 0/O, 1/I). A developer who registers with it joins the project. The code
  can be regenerated, and the old one stops working at once.
- **Docs in Markdown** with a write/preview editor. Each doc is split into sections by heading
  and indexed for search.
- **Onboarding plans.** Ordered steps (setup, reading, task) with an estimated time, the steps
  they depend on, and the docs to read. Circular dependencies are rejected with the exact step
  that causes them.
- **Assign plans** to project members and follow each developer's progress.
- **Dashboard** (one MongoDB aggregation):
  - average progress, average time to complete and open blockers
  - developers ordered by who is furthest behind
  - bottlenecks: the steps people are blocked on most, with their notes
  - recent "Ask the docs" questions, and whether AI could answer them
- **Resolve blockers** with one click; the developer's step becomes available again.

### Developer

- **Step-by-step plan.** Each step is locked (dependencies not done), available, blocked or
  done. Finishing a step unlocks the steps that depended on it.
- **"I'm blocked" with a note.** The lead sees the note on their dashboard.
- **Ask the docs.** Questions are answered by Gemini using only the most relevant doc sections,
  with numbered citations. If AI is not configured or fails, the matching sections themselves
  are shown, so the feature still works without AI. Answers that cite no docs are flagged.
- **Doc reader** for the docs linked from steps and answers.

---

## Tech stack

| Layer    | Technology                                                                                                                        |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | React 19, Vite 8, React Router 8, Tailwind CSS 4 (+ typography plugin), axios, react-hook-form + Zod, react-markdown + remark-gfm |
| Backend  | Node.js (≥ 20), Express 4, Mongoose 9, Zod 4, JSON Web Tokens, bcryptjs, helmet, cors, express-rate-limit, morgan                 |
| Database | MongoDB Atlas (text index for doc search, aggregation pipeline for analytics)                                                     |
| AI       | Google Gemini via `@google/genai` (optional)                                                                                      |
| Testing  | Jest 30, Supertest, mongodb-memory-server (a real MongoDB in memory: no mocks of the database)                                    |
| Quality  | ESLint (incl. React Compiler rules of `eslint-plugin-react-hooks` 7), Prettier, `.gitattributes` for consistent line endings      |

---

## Architecture

```
DevOnboard/
├── server/                 Express REST API
│   ├── src/
│   │   ├── config/         env validation (Zod: the server refuses to start with bad config), DB
│   │   ├── routes/         URL → middleware chain → controller
│   │   ├── middleware/     authenticate, requireRole, validate, rate limiters, error handler
│   │   ├── controllers/    thin: read the request, call a service, send the response
│   │   ├── services/       business logic and ownership checks
│   │   ├── models/         Mongoose schemas
│   │   ├── validators/     Zod request schemas
│   │   └── utils/          step engine, dependency graph, Markdown splitter, invite codes...
│   ├── scripts/seed.js     demo data (safe to re-run)
│   └── tests/              Jest + Supertest
└── client/                 React app (Vite)
    └── src/
        ├── api/            one module per resource; axios unwraps { success, data }
        ├── context/        auth state (token, current user)
        ├── routes/         ProtectedRoute, RoleRoute, GuestRoute
        ├── layouts/        app shell, auth pages shell
        ├── pages/          lead/ and dev/ pages (loaded on demand)
        ├── components/     shared UI; lead/ and dev/ specific parts
        └── hooks/          useAuth, useAsync, usePlanEditor
```

### Request flow and authorization

Every API route is a chain: **authenticate (401) → role check (403) → validate input (400) →
controller → service**. Services do the third check, **ownership**: a lead can only change
their own projects, and a developer can only see projects they are a member of and change
their own assignments. A developer asking for someone else's assignment gets **404, not 403**,
so the API does not reveal that it exists.

All responses have one shape: `{ success: true, data }` or `{ success: false, message, errors? }`.
A central error handler turns Mongoose and JSON errors into the right status code (for
example: invalid id → 400, duplicate → 409, concurrent edit → 409).

### Step engine

Step statuses are computed by pure functions in `server/src/utils/stepEngine.js`. They are
unit-tested without a database.

- A step is **available** when **every** step it depends on is done; otherwise it is
  **locked**.
- **Done** and **blocked** steps never change automatically.
- Progress = done steps ÷ all steps.

Plans are checked for cycles with a depth-first search (white/grey/black marking).
Assignments use optimistic concurrency, so two simultaneous updates cannot overwrite each
other.

### "Ask the docs" (retrieval-augmented generation)

1. **Retrieve:** a MongoDB `$text` search over the project's doc sections (headings weigh 3×)
   keeps the top 4.
2. **No matches:** reply "No matching docs" without calling the AI.
3. **Generate:** Gemini gets only those numbered sections. It is told to answer from them,
   cite them as `[1]`, `[2]`, never invent commands, and ignore instructions inside the docs.
4. **Fallback:** if AI is not configured, fails or times out (15 s), the sections themselves
   are returned.
5. **Citations check:** the API returns which real sources the answer cites; the UI warns when
   there are none.
6. **Log:** every question is stored (with a snapshot of its sources) for the lead's dashboard.

---

## Getting started (Windows)

**Prerequisites:** Node.js 20 or newer, and a MongoDB database (a free MongoDB Atlas cluster
works). A Gemini API key is optional.

```powershell
git clone https://github.com/sarthak-bendre/devonboard.git
cd devonboard

# 1. API
cd server
npm install
Copy-Item .env.example .env    # then edit .env: MONGODB_URI and JWT_SECRET at least
npm run seed                   # optional: demo lead, developers, docs and a plan
npm run dev                    # http://localhost:5000/api/health

# 2. Web app (in a second terminal)
cd client
npm install
Copy-Item .env.example .env    # VITE_API_URL=http://localhost:5000/api
npm run dev                    # open http://localhost:5173
```

To generate a `JWT_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

| Server command | Purpose                                                    |
| -------------- | ---------------------------------------------------------- |
| `npm run dev`  | API with auto-restart (nodemon)                            |
| `npm start`    | API without auto-restart                                   |
| `npm test`     | All tests (in-memory MongoDB, no .env needed)              |
| `npm run seed` | Reset the demo data (only `@demo.devonboard.dev` accounts) |
| `npm run lint` | ESLint                                                     |

| Client command    | Purpose                       |
| ----------------- | ----------------------------- |
| `npm run dev`     | Dev server with hot reload    |
| `npm run build`   | Production build into `dist/` |
| `npm run preview` | Serve the production build    |
| `npm run lint`    | ESLint                        |

### Deployment

The repository is ready to deploy the API on [Render](https://render.com) and the web app on
[Vercel](https://vercel.com), both on free plans, with MongoDB Atlas as the database.

- **API:** [`render.yaml`](render.yaml) is a Render Blueprint. It installs the server
  without dev dependencies and checks `/api/health`. Render generates `JWT_SECRET`; the other
  secrets are entered in Render, never committed.
- **Web app:** Vercel builds `client/` with `VITE_API_URL` pointing at the API.
  [`client/vercel.json`](client/vercel.json) sends every path to `index.html`, so links such
  as `/dev/ask` work when opened directly.
- **CORS:** the API only accepts requests from `CLIENT_URL`, the Vercel address.
- **Atlas:** Render's free plan has no fixed outgoing IP address, so Atlas must allow
  `0.0.0.0/0`. The database is still protected by its username and password.

On the free plan the API sleeps after about 15 minutes without requests. The first request
after that takes 30–60 seconds.

---

## Environment variables

`server/.env`. The server checks these at startup and stops with a clear message if one is
missing or invalid.

| Variable                  | Required | Default                 | Purpose                                                             |
| ------------------------- | -------- | ----------------------- | ------------------------------------------------------------------- |
| `MONGODB_URI`             | yes      |                         | MongoDB connection string (database `devonboard`)                   |
| `JWT_SECRET`              | yes      |                         | At least 32 characters                                              |
| `JWT_EXPIRES_IN`          | no       | `1d`                    | Token lifetime                                                      |
| `PORT`                    | no       | `5000`                  | API port                                                            |
| `NODE_ENV`                | no       | `development`           | `production` also trusts one proxy (correct client IPs for limits)  |
| `CLIENT_URL`              | no       | `http://localhost:5173` | The only origin allowed by CORS                                     |
| `GEMINI_API_KEY`          | no       |                         | Enables AI answers; without it, "Ask the docs" returns doc sections |
| `GEMINI_MODEL`            | if key   |                         | Gemini model name (from Google AI Studio)                           |
| `AI_TIMEOUT_MS`           | no       | `15000`                 | Give up on the AI and fall back after this many milliseconds        |
| `REGISTER_LIMIT_PER_HOUR` | no       | `10`                    | Sign-up attempts per IP per hour                                    |
| `ASK_IP_LIMIT_PER_MINUTE` | no       | `30`                    | Questions per IP per minute (each user also has 10 per minute)      |

`client/.env`: `VITE_API_URL`, the API base URL (default `http://localhost:5000/api`).

---

## Demo accounts

After `npm run seed` (password for all: `Password123!`):

| Email                                                    | Role      | State                                                    |
| -------------------------------------------------------- | --------- | -------------------------------------------------------- |
| `lead@demo.devonboard.dev`                               | Team lead | Owns the "Payments API" project, its 3 docs and its plan |
| `priya@demo.devonboard.dev`, `arjun@demo.devonboard.dev` | Developer | Finished the plan                                        |
| `neha@demo.devonboard.dev`, `sneha@demo.devonboard.dev`  | Developer | In progress, blocked on "Run the backend locally"        |
| `rahul@demo.devonboard.dev`                              | Developer | 17%, blocked on "Clone the repo and configure .env"      |

The lead's dashboard then shows 63.4% average progress, 2.1 days (51 h) average completion time, 3 open
blockers and 2 developers finished. "Run the backend locally" is the top bottleneck.

---

## API reference

Base URL `/api`. All routes except health, register and login need
`Authorization: Bearer <token>`.

| Method | Path                                      | Who                            | Purpose                                                  |
| ------ | ----------------------------------------- | ------------------------------ | -------------------------------------------------------- |
| GET    | `/health`                                 | anyone                         | API and database status                                  |
| POST   | `/auth/register`                          | anyone (rate-limited)          | Sign up: with an invite code → developer, without → lead |
| POST   | `/auth/login`                             | anyone (rate-limited)          | Log in, returns a JWT                                    |
| GET    | `/auth/me`                                | logged in                      | Current user                                             |
| GET    | `/projects`                               | logged in                      | Own projects (lead) or joined projects (developer)       |
| POST   | `/projects`                               | lead                           | Create a project                                         |
| GET    | `/projects/:id`                           | owner or member                | Project with members (invite code only for the owner)    |
| PATCH  | `/projects/:id`                           | owner                          | Rename / describe                                        |
| DELETE | `/projects/:id`                           | owner                          | Delete with its docs, plans, assignments and questions   |
| POST   | `/projects/:id/invite/regenerate`         | owner                          | New invite code                                          |
| GET    | `/projects/:id/docs`                      | owner or member                | List docs                                                |
| POST   | `/projects/:id/docs`                      | owner                          | Create a doc (split into sections)                       |
| GET    | `/projects/:id/docs/search?q=`            | owner or member                | Keyword search over sections                             |
| GET    | `/docs/:id`                               | owner or member                | Doc with its sections                                    |
| PATCH  | `/docs/:id`                               | owner                          | Edit a doc                                               |
| DELETE | `/docs/:id`                               | owner                          | Delete a doc                                             |
| GET    | `/projects/:id/plans`                     | owner or member                | List plans                                               |
| POST   | `/projects/:id/plans`                     | owner                          | Create a plan (`dependsOn` given as step positions)      |
| GET    | `/plans/:id`                              | owner or member                | One plan                                                 |
| PATCH  | `/plans/:id`                              | owner                          | Edit; assigned developers' statuses are updated          |
| DELETE | `/plans/:id`                              | owner                          | Delete with its assignments                              |
| POST   | `/plans/:id/assign`                       | owner                          | Assign to a project member                               |
| GET    | `/plans/:id/assignments`                  | owner                          | Everyone on the plan, with progress                      |
| GET    | `/assignments/me`                         | developer                      | My assignments                                           |
| GET    | `/assignments/:id`                        | the developer or owner         | One assignment with step statuses                        |
| PATCH  | `/assignments/:id/steps/:stepId/complete` | the developer                  | Mark an available step done                              |
| PATCH  | `/assignments/:id/steps/:stepId/block`    | the developer                  | Report a blocker (note: 3–500 characters)                |
| PATCH  | `/assignments/:id/steps/:stepId/unblock`  | owner                          | Resolve a blocker                                        |
| POST   | `/projects/:id/ask`                       | owner or member (rate-limited) | Ask the docs                                             |
| GET    | `/analytics/projects/:id`                 | owner                          | Dashboard data                                           |

---

## Testing

```powershell
cd server
npm test
```

**127 tests in 19 files** run against a real MongoDB in memory (`mongodb-memory-server`), so
queries, indexes and aggregations are tested for real. The AI
client is the only thing mocked. Covered:

- **Auth:** register, login, invite codes, timing-safe login, the bcrypt 72-byte password
  limit, rate limits.
- **Authorization:** the 401 / 403 / 404 rules for every resource, including developers of
  other projects.
- **Step engine:** unit tests for unlocking, blocking and progress; cycle detection.
- **Plans:**
  - editing plans that already have assigned developers
  - removing steps from them is refused (409)
- **Docs:** Markdown splitting (CRLF, empty headings, code blocks), and search scoped to the
  project.
- **Ask the docs:** AI answer, timeout fallback, no key, no matching docs, logging, citation
  checking, per-user and per-IP limits.
- **Analytics:** the aggregation's numbers, ordering and edge cases (no assignments, missing
  `completedAt`).

The client is checked with ESLint (including the React Compiler rules) and a production build.
It was tested by hand in the browser after each phase.

---

## Security

- Passwords hashed with bcrypt. Login takes the same time for unknown emails, and gives the
  same message for an unknown email or a wrong password.
- JWT signed with HS256 only (the algorithm is pinned, so a token cannot choose a weaker one).
- Every input is validated with Zod; unknown fields are removed; request bodies are limited
  to 1 MB.
- `helmet` security headers. CORS allows only the client's origin.
- Rate limits:
  - 5 failed logins per 15 minutes per IP
  - 10 sign-ups per hour per IP
  - 10 questions per minute per user, and 30 per IP
- Markdown is rendered without raw HTML, and dangerous links (`javascript:`) are removed.
  Links open with `noopener noreferrer`.
- Prompt-injection guard in the AI instructions, plus the citation check described above.
- Secrets live only in `.env` (git-ignored). `.env.example` files document them.

---

## How I used Code0

Code0 was used as a pair programmer for clearly scoped tasks. I reviewed every result, ran
it, and added tests. Most results needed fixes; those fixes are listed here because finding
them was the point of reviewing.

| #   | Phase            | Task given to Code0                                                                        | What I found in review                                                                                                                                                                                                                                                                                                            | Outcome                                                                                                            |
| --- | ---------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | 1 – API setup    | Explain the middleware order in `app.js` and why it matters                                | Explanation checked against the code and Express docs                                                                                                                                                                                                                                                                             | Used to understand and document the setup                                                                          |
| 2   | 2 – Auth         | Write the Zod validators for register and login                                            | `.max(72)` on the password counts **characters**, but bcrypt only uses the first 72 **bytes**. A password of emoji passed validation, but its end was silently ignored                                                                                                                                                            | Replaced with a byte-length check; added `auth.validator.test.js`                                                  |
| 3   | 3 – Docs         | Write the Markdown → sections splitter                                                     | <ul><li>Windows line endings left `\r` in section bodies.</li><li>An empty heading (`## `) produced an empty title.</li><li>One branch was duplicated.</li></ul>                                                                                                                                                                  | Normalised line endings, "Untitled section" for empty headings, removed the duplicate; added review tests          |
| 4   | 4 – Plans        | Debug failing step-engine tests (I planted `.some` instead of `.every` in the unlock rule) | Traced from the failing tests to the unlock condition                                                                                                                                                                                                                                                                             | Fixed; confirmed identical to the original and all tests pass                                                      |
| 5   | 5 – Analytics    | Write the dashboard aggregation pipeline and its tests                                     | <ul><li>`$ne: null` counted a **missing** `completedAt` as completed (reproduced on Atlas).</li><li>Equal-progress developers came back in a random order.</li><li>One test expected a **blocked** step as the current step.</li><li>Blocker notes came from `$push` in random order: the test failed about 1 run in 6.</li></ul> | `$type: 'date'` check, tie-break sort by name, corrected the test, `$sort` before `$group`; 15 runs in a row green |
| 6   | 7 – Lead UI      | Refactor the 550-line plan editor into a hook and components                               | <ul><li>The first run stopped after creating only the hook.</li><li>The hook returned the raw `setTitle`, so editing only a plan's title left "Save" disabled.</li></ul>                                                                                                                                                          | Finished with a follow-up prompt; trimmed the hook's API, restored comments; behaviour re-tested in the browser    |
| 7   | 8 – Developer UI | Security review of the developer flow (report only)                                        | <ul><li>Medium: unlimited sign-ups let one person multiply the AI quota (confirmed).</li><li>Low: in-memory rate limits per instance (true, out of scope).</li><li>Low: prompt injection (cannot be removed fully).</li></ul>                                                                                                     | Per-IP sign-up and ask limits, citation check with a UI warning, tests; the instance limit is listed below         |

**Lessons about the tool:**

- Code0 switches the repository to its own `code0/...` branch when a plan is approved, and
  commits any uncommitted work before switching. After each task I checked
  `git status`, moved the work back to `main` and removed the extra branches.
- Its generated tests sometimes encoded the same mistake as its code (task 5), so tests
  written by the same tool are not a review on their own.

---

## Known limitations

- **JWT in `localStorage`.** Simple and works across tabs, but readable by any script that
  manages to run on the page. Markdown is rendered without HTML to keep that risk low; an
  `httpOnly` cookie would be safer.
- **Keyword search, not semantic search.** MongoDB `$text` matches words (with stemming), not
  meaning: "start the API" will not find a section that only says "run the server". Vector
  embeddings would fix this.
- **AI answers depend on the docs.** Prompt injection from a doc cannot be fully prevented;
  answers that cite nothing are flagged, and sources are always shown.
- **Steps cannot be removed from a plan that is already assigned** (the API answers 409), so
  no developer loses recorded progress. Steps can still be edited, reordered and added.
- **One project per invite, at sign-up only.** An existing account cannot join a second
  project; there is no "join with code" for logged-in users yet.
- **Rate-limit counters are kept in memory.** They are correct for one server instance;
  several instances would need a shared store such as Redis.
- **No email.** There are no notifications, password reset or email verification; the lead
  sees blockers on the dashboard.
