# Keyloop Sales Lead Management Tool

The application implements a role-based lead inbox, lead detail view, chronological follow-up history, and a four-stage lead workflow. It uses the supplied React and Express baseline as an architectural starting point rather than retaining its Blog domain.

The implementation plan is in [`docs/plan.md`](docs/plan.md), the architecture is in the [System Design Document](docs/system-design.md), the scope of each version is in [`docs/version-1.md`](docs/version-1.md) and [`docs/version-2.md`](docs/version-2.md), and the challenge requirements are in [`docs/requiments.md`](docs/requiments.md).

## Stack

- React 19, Vite, React Router, and Material UI
- Express 5 and Mongoose
- JWT authentication
- Vitest and Testing Library for client tests
- Node's test runner and Supertest for API tests

## Structure

- `client/` — React application
- `server/` — Express API and MongoDB models
- `docs/` — requirements, system design, planning, and version documentation

## Setup

1. Install Node.js 22 or later. No local MongoDB is needed; the app uses a free-tier [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.
2. Create the database:

   1. Create a free (M0) Atlas cluster.
   2. Create a database user with its own username and password.
   3. Under Network Access, allow your current IP address.
   4. Copy the cluster's connection string (`mongodb+srv://...`) from **Connect → Drivers**.
   5. Use one database name for development and a different one for tests, for example `keyloop` and `keyloop-test`. The tests delete all users and leads in the test database.

3. Install dependencies:

   ```shell
   npm ci
   npm ci --prefix client
   npm ci --prefix server
   ```

4. Copy `server/.env.example` to `server/.env`, then set a non-placeholder JWT `SECRET` of at least 32 characters, `MONGODB_URI`, `TEST_MONGODB_URI`, and distinct passwords of at least 12 characters for `SEED_MANAGER_PASSWORD`, `SEED_SALES1_PASSWORD`, and `SEED_SALES2_PASSWORD`. The development and test URIs must target different databases. `server/.env` is git-ignored; never commit it or share the connection string.
5. Seed the demo users (`manager`, `sales1`, `sales2`) and representative leads:

   ```shell
   npm run seed --prefix server
   ```

The seed command is an idempotent local/demo convenience and refuses to run in production. In the app, a manager simulates the upstream website by creating leads in the UI.

## Roles and lead workflow

| Role | Can do |
| --- | --- |
| `manager` | See every lead, create leads, assign or reassign them to a salesperson |
| `salesperson` | See only their assigned leads, log follow-ups, and move a lead through its stages |

Stages are `new → contacted → qualified → closed`. A lead moves forward one stage at a time, or can be closed from any open stage (a lost lead). `closed` is final. A note is optional when moving to `contacted` and required for `qualified` or `closed`. Logging a follow-up without changing stage always requires a note. The rules live in `server/utils/leadStages.js`; the API returns each lead's `allowedTransitions`, so the UI does not duplicate them.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Run client and server in development mode |
| `npm run build` | Build the client |
| `npm start` | Run the server in production mode |
| `npm run lint` | Lint the client |
| `npm test` | Run server and client tests |
| `npm run test:server` | Run API tests |
| `npm run test:client` | Run client tests |
| `npm run start:test --prefix server` | Run the API with `NODE_ENV=test` for REST Client testing |
| `npm run seed --prefix server` | Create/update the demo users and sample leads |

## Testing

```shell
npm test                # server and client tests
npm run test:server     # API tests only
npm run test:client     # client tests only
```

API tests run against the real Express app and the database in `TEST_MONGODB_URI` on your Atlas cluster. They delete all users and leads in that database before each test, so it must be a dedicated test database that differs from `MONGODB_URI`, never real data. The suite covers authentication, role-based visibility, activity persistence, every stage-transition and note rule, and the manager-only actions. Client tests cover the inbox and the stage and note form.

### Manual API smoke tests with VS Code REST Client

The repository includes `.rest` request collections in `server/requests/` for the REST Client extension recommended in `.vscode/extensions.json`.

1. Start the API and set the local values in `.vscode/settings.json`: password fields, returned JWT `token`, `leadId`, and `salespersonId`.
2. Run `login.rest` to obtain manager or salesperson tokens.
3. Use `users.rest` and `leads.rest` to exercise authorization, lead creation, assignment, activity logging, and stage transitions.
4. To use the test-only reset and isolated test database, run `npm run start:test --prefix server` in a separate terminal. Use `testing.rest` only with this test server and never while the API is connected to development or production data.

REST Client requests are for repeatable manual smoke testing and diagnosis. They do not replace the automated Node/Supertest API suite or the Vitest client tests.

## Observability

Each request writes one structured JSON log line (request ID, method, path, status, duration) and returns the ID in the `x-request-id` header. Metrics and tracing are described as future work in the [System Design Document](docs/system-design.md#7-observability-strategy).

## GenAI collaboration narrative

GitHub Copilot was used in a chat session as a reviewer, designer and implementation partner. The design-phase detail is in the [System Design Document](docs/system-design.md#10-genai-assisted-design).

**High-level strategy for guiding the AI**
- Chose the scenario with AI as a reviewer, not a decider: chat compared the four scenarios (initial analysis by MAI Code 2, recommending Scenario C), then a separate `/rubber-duck` review challenged that choice (thin domain logic, weak browser-only logging, UI-polish time risk) and leaned towards Scenario D. I reviewed both and decided on Scenario C based on that review, then added roles, assignment and stage rules to answer the "limited domain logic" critique. Full record: [`planning/scenario-selection-analysis.md`](planning/scenario-selection-analysis.md).
- Started Version 1 from my own baseline project (React/Vite + Express/Mongoose with JWT auth) instead of generating from scratch, and had the AI replace its Blog domain with leads and activities.
- Started from the requirements and asked for a gap analysis before writing code, so the work was driven by what the brief requires.
- Constrained the scope: when the analysis suggested many extra entities, I steered it to a small MVP that is enough to demo.
- Turned open design questions into explicit choices (roles, stages, transitions, note rules), answered them myself, and had the decisions recorded in [`docs/version-2.md`](docs/version-2.md).
- Required the AI to show proposed documentation changes for approval before writing them, and redirected it when it edited the wrong file.

**Process to verify and refine the output**
- Second opinion: the scenario recommendation was cross-checked with an independent `/rubber-duck` review, and I made the final decision based on that review.
- Review: the AI's findings were checked against the repository, and the generated code and documents were read before being accepted.
- Corrections made during the collaboration: the version history was kept intact by moving new scope into `docs/version-2.md`.
- Tests: business rules (stage transitions, note requirements, role visibility, manager-only actions) are encoded as API tests, and the stage form behavior as client tests, rather than relying on the AI's description of the code.
- Results: the test suite is run manually by the author with `npm test`. Record the result of the latest run here: _not yet recorded_.

**Level of output quality**
- Strong: gap analysis, design reasoning, consistent code and documentation, and server-side rules with matching tests.
- Needed human correction: scope (the first analysis suggested more than an MVP needs) where documentation changes were placed.
- Not independently verified by the AI: it did not run the tests or the application in this session, so correctness claims rest on code review until the author's run is recorded above.

**How the output improved the final quality**
- The gap analysis found the missing System Design Document and GenAI sections, and the unused `status` and `assignedTo` fields.
- Putting the stage rules in one server module that the API sends to the UI removed duplicated rules, and the atomic status match prevents two users from conflicting.
- Tests written alongside the code cover the rules the design depends on, including the negative cases (skipped stage, missing note, another salesperson's lead).

## Authentication

The application does not expose public registration. The seed command creates `manager`, `sales1` and `sales2`, using separate passwords from `SEED_MANAGER_PASSWORD`, `SEED_SALES1_PASSWORD`, and `SEED_SALES2_PASSWORD`.

## API

All endpoints require a bearer token except login:

| Endpoint | Role | Description |
| --- | --- | --- |
| `GET /api/leads` | any | Manager: all leads. Salesperson: assigned leads only |
| `GET /api/leads/:id` | any | Lead details with chronological activities |
| `POST /api/leads` | manager | Create a lead, optionally with `assignedTo` |
| `PATCH /api/leads/:id/assignee` | manager | Assign, or clear with `null` |
| `POST /api/leads/:id/activities` | salesperson | Log a note, optionally with a target `status` |
| `GET /api/users/salespeople` | manager | List salespeople for assignment |

`POST /api/login` accepts `username` and `password`.
