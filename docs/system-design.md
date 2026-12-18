# System Design Document: Sales Lead Management Tool

Scenario C (Demand): a lightweight tool that helps salespeople manage and track incoming leads from a dealership website. This document describes the architecture of the implemented MVP ([Version 2](version-2.md)).

## 1. Goals and scope

- **Lead inbox:** list incoming leads.
- **Lead details:** show full lead data and a chronological log of follow-up activities.
- **Activity logging:** let a salesperson log a follow-up, persisted for later viewing.
- **MVP additions (Version 2):** manager and salesperson roles, lead creation and assignment, and a four-stage workflow with per-stage note rules.

Deliberately out of scope: a real website ingestion pipeline, extra entities (Customer, Vehicle, Dealership), notifications, pagination, and an external observability platform. See [section 9](#9-assumptions-risks-and-future-work).

## 2. Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React SPA<br/>(Vite, MUI, React Router)"]
    end

    subgraph Server["Express API (Node.js)"]
        LOG["Request logger<br/>(x-request-id, duration)"]
        JWT["JWT validation<br/>(express-jwt)"]
        ROLE["userExtractor, requireRole,<br/>leadExtractor (visibility)"]
        CTRL["Controllers<br/>login, leads, users"]
        RULES["Stage rules<br/>leadStages.js"]
        ERR["Error handler"]
    end

    DB[("MongoDB<br/>users, leads<br/>(activities embedded)")]

    UI -- "HTTPS + Bearer JWT" --> LOG --> JWT --> ROLE --> CTRL
    CTRL --> RULES
    CTRL -- Mongoose --> DB
    CTRL --> ERR
    ERR -- "JSON error" --> UI
```

In production the Express server also serves the built client, so one process and one origin host the whole app.

## 3. Components

| Component | Role |
| --- | --- |
| **React SPA** (`client/`) | Login, role-aware inbox, lead details with activity history, stage and note form, manager "New lead" form and assignment. Renders from server data and does not hold business rules. |
| **Request logger** | Assigns or reuses an `x-request-id`, and writes one structured JSON log line per request with method, path, status and duration. |
| **JWT validation** | Rejects any `/api` request without a valid token, except login. |
| **userExtractor / requireRole** | Loads the authenticated user and enforces role-restricted routes (403). |
| **leadExtractor** | Loads the lead and applies visibility: a salesperson only reaches their own leads, otherwise 404. |
| **Controllers** (`server/controllers/`) | `login` issues tokens; `leads` handles inbox, details, creation, assignment and activities; `users` lists salespeople for assignment. |
| **Stage rules** (`server/utils/leadStages.js`) | Single source of truth for allowed stage transitions and which stages need a note. |
| **Error handler** | Maps cast, validation, duplicate-key and auth errors to clear JSON responses. |
| **MongoDB** | Hosted on a MongoDB Atlas free-tier (M0) cluster; there is no local database. Stores `users` and `leads`, with activities embedded as subdocuments of a lead. Development and tests use separate databases on the cluster. |

### Data model

- **User:** `username` (unique), `name`, `passwordHash`, `role` (`manager` or `salesperson`).
- **Lead:** customer and contact details, vehicle interest, message, source, `receivedAt`, `status`, `assignedTo` (User), and `activities`.
- **Activity (embedded):** `note`, `createdAt`, `createdBy` (User), and optional `fromStatus` and `toStatus` when the activity changed the stage.

## 4. Data flow

1. **Sign in:** the client posts credentials to `POST /api/login`, receives a JWT plus the user's role, and stores it in local storage.
2. **Inbox:** `GET /api/leads` returns all leads to a manager, or only assigned leads to a salesperson, newest first.
3. **Create and assign (manager):** `POST /api/leads` creates a lead in stage `new`, optionally assigned. `PATCH /api/leads/:id/assignee` reassigns it. This simulates the upstream website feed.
4. **Details:** `GET /api/leads/:id` returns the lead with its activities sorted oldest first, and the `allowedTransitions` for its current stage.
5. **Log a follow-up or change stage (salesperson):** the client posts `{ note, status }` to `POST /api/leads/:id/activities`. The server validates the transition and the note, then appends the activity and updates the status in a single atomic write.
6. **Response:** the updated lead is returned and the UI re-renders, including the new `allowedTransitions`.

### Stage workflow

```mermaid
stateDiagram-v2
    [*] --> new
    new --> contacted
    contacted --> qualified
    qualified --> closed
    new --> closed
    contacted --> closed
    closed --> [*]
```

- Move forward one stage at a time, or close from any open stage (a lost lead). `closed` is final.
- A note is optional for `contacted`, required for `qualified` and `closed`, and always required for a plain follow-up.
- The server enforces both rules. The match on the current status in the update filter rejects concurrent changes with 409.

## 5. Technology choices

| Choice | Justification |
| --- | --- |
| **React 19 + Vite** | Fast development loop and a simple static build; matches the supplied baseline. |
| **Material UI + React Router** | Ready-made accessible components for forms, lists and selects, so the time goes into behavior rather than styling; routing gives direct links to a lead. |
| **Node.js + Express 5** | Small, well-understood API layer. Express 5 forwards async errors to the error handler without wrappers. |
| **MongoDB (Atlas free tier) + Mongoose** | Lead records are document-shaped and activities belong to one lead, so embedding them gives atomic append and one-read details without joins. Hosted Atlas removes any local database setup, which suits a time-boxed build and gives reviewers the same environment. Mongoose adds schema validation and enum enforcement. |
| **JWT (express-jwt, jsonwebtoken) + bcryptjs** | Stateless authentication that suits an SPA and a single API; passwords are stored hashed. Roles are read from the database on each request, so a role change takes effect immediately. |
| **Node test runner + Supertest** | API tests run against the real Express app and database with no extra framework. |
| **Vitest + Testing Library** | Fast component tests that match how the UI is used. |

Embedding activities was chosen over a separate collection because the requirement centres on each lead's history. If activities needed independent querying or very large volumes, a separate collection would be the next step.

## 6. Security

- All `/api` routes except login require a valid JWT; the secret comes from the environment.
- Authorization is server-side: role checks on manager and salesperson routes, and ownership checks on every lead access. The UI hiding controls is a convenience, not a control.
- Leads belonging to another salesperson return 404 so their existence is not revealed.
- Ownership is rechecked in the final read and in the atomic activity update, so a salesperson who loses a lead to reassignment can no longer read or change it.
- Login accepts only string credentials, and Mongoose `sanitizeFilter` is enabled, so query-operator payloads such as `{ "$ne": "" }` cannot be used to authenticate.
- There is no public registration; demo users are created by the seed script, each with its own password (at least 12 characters). The seed refuses to run when `NODE_ENV=production`.
- Startup fails if `SECRET` is missing, shorter than 32 characters or a placeholder, or if `MONGODB_URI` and `TEST_MONGODB_URI` point at the same database. This matters because the tests wipe the test database.
- The `/api/testing/reset` route is mounted only when `NODE_ENV=test`.
- The database is an Atlas cluster, so its credentials live only in the git-ignored `server/.env`, the Atlas database user has no more access than the app needs, and Network Access limits which IPs can connect.

## 7. Observability strategy

### Implemented

- **Structured request logs:** one JSON line per request with `requestId`, method, path, status and `durationMs`. The path excludes the query string and no request bodies, tokens or customer data are logged.
- **Correlation ID:** `x-request-id` is accepted from the caller or generated, returned in the response header, and included in the log line, so a client error can be matched to a server log.
- **Errors:** the error handler logs the message of unhandled errors and returns clean JSON to the client.
- Logging is silenced when `NODE_ENV=test`.

### Planned, not implemented

- **Metrics:** expose a `/metrics` endpoint (Prometheus format) with request count and latency histograms by route and status, error counts, and business counters such as leads created and stage changes by target stage.
- **Tracing:** add OpenTelemetry auto-instrumentation for Express and MongoDB, propagating the existing request ID as the trace correlation key, exporting to an OTLP collector.
- **Log shipping and alerting:** ship the JSON logs to a central store and alert on error rate and p95 latency.
- **Health checks:** liveness and readiness endpoints, the latter checking the database connection.

## 8. Testing strategy

- **API tests** (`server/tests/lead_api.test.js`) cover authentication, inbox ordering, role-based visibility, activity persistence, empty-note rejection, every stage rule (forward step, skipped stage, close from any open stage, closed being final, note required for `qualified` and `closed`), manager-only actions, and salesperson-only stage changes.
- **Security tests** in the same file cover rejection of login operator and non-string payloads, loss of access after a lead is reassigned, and the database-identity comparison used to keep the test database separate.
- **Client tests** cover the inbox rendering and links, and the stage form (only allowed stages offered, note requirement changing with the chosen stage, submitted payload).
- Business rules are tested at the API level because the server is the authority; the client tests confirm it presents the server's rules.

## 9. Assumptions, risks and future work

### Assumptions

- Leads arrive from an upstream system; the manager's "New lead" form simulates that feed for the demo.
- Roles are fixed to manager and salesperson, and each lead has at most one assignee.
- Activities are ordered by server-generated timestamps.

### Risks

| Risk | Mitigation or note |
| --- | --- |
| JWT stored in local storage is exposed to XSS | Acceptable for an MVP; an HttpOnly cookie would be the production choice. |
| A manager cannot log follow-ups, so an absent salesperson blocks a lead | Managers can reassign; allowing managers to log notes is a small server change (see [Version 2](version-2.md)). |
| The lead list has no pagination | Fine for demo volumes; add pagination and status filters before real volumes. |
| The free tier has limited storage, no backups and may pause when idle | Fine for a demo; move to a paid tier with backups for real use. |
| Metrics and tracing are not implemented | Described in section 7; logs with a correlation ID cover basic diagnosis. |

### Future work

Customer, Vehicle and Dealership entities; duplicate-lead detection; website ingestion endpoint; teams and branch scoping; reopening closed leads; notifications and follow-up reminders; pagination, filtering and search; metrics and tracing.

## 10. GenAI-assisted design

GenAI (GitHub Copilot in a chat session) assisted the design phase as a reviewer and a drafting partner. A human made every decision and approved edits before they were applied.

| Phase | How GenAI helped | Human role |
| --- | --- | --- |
| **Scenario selection** | Compared the four scenarios (MAI Code 2); a `/rubber-duck` review critiqued the pick and leaned towards Scenario D. See [scenario-selection-analysis](../planning/scenario-selection-analysis.md). | Reviewed both and decided on Scenario C based on that review, planning extra domain logic to offset the critique. |
| **Baseline** | Adapted my existing React/Vite + Express/Mongoose baseline to the lead domain, replacing the Blog code. | Supplied the baseline and defined the target domain. |
| **Requirements analysis** | Compared the first implementation against the requirements and listed gaps: missing deliverables, a `status` field nothing could change, and an `assignedTo` field nothing set. Listed candidate entities beyond User and Lead. | Judged which gaps matter for a time-boxed test and decided to avoid a full CRM. |
| **Scoping** | Recommended keeping the User, Lead and embedded Activity model and documenting the other entities as future work. | Chose an MVP that is enough to demo, with roles and a stage workflow added. |
| **Design decisions** | Proposed defaults for roles, stages, transitions and note rules, and asked for confirmation on each. | Chose the rules: forward one step or close from any stage, notes required for `qualified` and `closed`, manager creates and assigns, salesperson updates. |
| **Architecture** | Drafted the component split, the rules-on-the-server approach, the atomic stage update, and this document. | Reviewed the plan and the planned file changes before approving them. |
| **Review of gaps** | Re-checked the requirements against the repository and flagged the missing System Design Document and GenAI sections. | Asked for the gaps to be closed. |

What was done to keep the output trustworthy:

- Recommendations were cross-checked with a second, independent review before a scenario was chosen, and I made the final choice based on that review.
- The AI's claims about the codebase were based on reading the actual files, not assumptions.
- Design decisions were presented as choices with a recommended default, and the human's answer was recorded in [Version 2](version-2.md).
- Proposed documentation changes were shown for review before being written.
- Rules the design depends on (stage transitions, note requirements, visibility) are backed by automated tests rather than trusted because the AI wrote them.

See the README for the full collaboration narrative.
