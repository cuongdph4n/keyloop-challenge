# Plan: Sales Lead Management Tool

## Goal

Adapt the attached React/Vite + Express/Mongoose baseline into Scenario C: a JWT-protected lightweight lead inbox where salespeople can view lead details and persist chronological follow-up activities.

## Documented assumptions

> **Superseded in part by [Version 2](version-2.md):** leads are now created by a manager in the UI (simulating the upstream feed), and salespeople see only leads assigned to them. The assumptions about lead creation and about every salesperson seeing every lead below describe Version 1.

The requirements intentionally leave several details open. The System Design Document must record these assumptions, their rationale, and their impact:

- A MongoDB database already exists and contains representative sample leads; the application reads and updates those records rather than building a dealership website ingestion pipeline.
- The sample Lead schema may be normalized to fields needed by this tool: customer name, email, phone, message, vehicle interest, source, received timestamp, status, assignment, and follow-up activities. Optional contact/vehicle fields remain optional, while a lead must have an identifiable customer and received timestamp.
- Lead creation comes from an existing upstream system and is outside this scenario. For local demonstration and tests, provide a deterministic seed script/data set without exposing a public production lead-creation endpoint.
- The baseline JWT user flow represents authenticated salespeople. Public self-registration is disabled or replaced by controlled demo-user provisioning; all lead endpoints require authentication.
- All authenticated salespeople may view all leads and add follow-ups. Assignment and role-based authorization are not required by the scenario and remain future work.
- Activities are ordered by server-generated timestamps, then creation order. Concurrent additions must both persist through an atomic array append.
- Status values are limited to `new`, `contacted`, `qualified`, `closed`; unknown stored values remain displayable to avoid hiding legacy sample data.
- Logs and metrics are local-structured and lightweight for this challenge; external monitoring, distributed tracing infrastructure, and real-time notifications are future work unless required by the runtime.
- GenAI assists planning, design, and code review, but all generated output is verified with tests, lint/build commands, and manual requirement checks.

## Baseline decisions

- Preserve the existing full-stack structure: `client/` React app and `server/` Express API.
- Reuse the baseline authentication flow, Material UI, Axios, React Router, Mongoose, Supertest, and Vitest/Testing Library patterns.
- Keep the `User` model for salesperson identity and JWT middleware, but remove Blog-specific fields and integrations from the user/domain surface.
- Store activities as embedded Lead subdocuments because the requirement centers on each lead's history and this gives atomic retrieval/update behavior without an unnecessary collection.
- Treat the existing sample database as the source of leads. Add a non-destructive import/compatibility layer or documented field mapping if sample field names differ; do not silently replace production/sample data.

## Phase 0: Baseline migration and sample data

1. Copy only the required baseline application files into the implementation workspace; exclude its Git metadata, committed `.env`, dependency outputs, and obsolete blog request fixtures.
2. Inventory and remove Blog references across `app.js`, `models/user.js`, user controllers, middleware, testing reset, test helpers, scripts, UI components, services, and README files.
3. Add a controlled demo salesperson and a deterministic idempotent lead seed command for local/test use. Require explicit environment opt-in before destructive reset operations.
4. Validate the assumed sample Lead schema against existing DB records. If field names differ, implement a documented mapping/default strategy without dropping records.
5. Update root scripts to be cross-platform where possible and accurately target the `client/` and `server/` directories.

## Phase 1: Define the lead domain and API

1. Add `server/models/lead.js` with fields for source, `receivedAt`, status, contact details, vehicle interest, message, assignment, and embedded activities.
2. Validate useful required fields while tolerating realistic optionality in sample leads. Give leads and activities serialized `id` fields, remove internal MongoDB fields, and preserve legacy records.
3. Replace the Blog router with a Lead router:
   - `GET /api/leads` — inbox data, newest received lead first.
   - `GET /api/leads/:id` — full details with activities sorted chronologically.
   - `POST /api/leads/:id/activities` — atomically append a follow-up and return the updated lead.
4. Require JWT authentication and load the authenticated salesperson. Record salesperson identity and a server timestamp on every activity.
5. Keep public registration closed for this scenario and provision users separately. Add explicit handling for malformed IDs, invalid payloads, missing leads, authentication failures, and database errors.
6. Before other development work, replace body logging with sanitized structured logging containing request ID, method, path, status, and duration; never log credentials or personal message bodies.

## Phase 2: Build the lead inbox and details experience

1. Replace `client/src/services/blogs.js` with `services/leads.js` for inbox loading, lead detail loading, and activity creation, retaining bearer-token injection and restoring it after reload from stored login state.
2. Replace the Blog-oriented routes with:
   - `/` — authenticated Lead Inbox.
   - `/leads/:id` — authenticated Lead Details.
   - `/login` — salesperson login.
3. Build an accessible Material UI inbox showing customer, contact, vehicle interest, status, and received time, newest first, plus loading, empty, and error states.
4. Build a details page that fetches directly by ID so refresh and deep links work. Show all lead fields and a chronological activity timeline.
5. Add an activity form with non-empty validation, in-flight disabling to prevent duplicate submission, visible errors, and a refreshed/persisted activity list after success.
6. Retain the baseline app shell, notifications, lazy loading, protected routes, logout behavior, and responsive layout; rename all visible Blog terminology to Leads/Activities.

## Phase 3: Add focused business-logic tests

1. API tests with Supertest:
   - Read the seeded inbox and verify JSON, newest-first ordering, and full representation.
   - Load one lead with complete details and chronological activities.
   - Reject anonymous reads/writes and public registration as applicable.
   - Persist a valid activity with authenticated salesperson and server timestamp.
   - Reject blank activity text, unknown leads, and malformed IDs.
   - Verify concurrent activity additions are retained rather than overwritten.
   - Verify safe `id` serialization and no internal fields.
2. Client tests with Vitest/Testing Library:
   - Inbox renders representative sample leads and links to detail routes.
   - Directly routed detail view fetches and renders the lead plus ordered activities.
   - Activity submission adds the persisted result, handles failure, and disables duplicate submission.
   - Cover loading, empty, validation, unauthorized, and load-error states.
3. Keep test data isolated in `TEST_MONGODB_URI`, require the test-only environment, and make reset/seed fixtures explicit and safe.

## Phase 4: Document architecture and operation

1. Add `README.md` at the app root with prerequisites, configuration, sample DB assumption, demo-user/seed setup, install/start/build/test commands, API overview, and production behavior.
2. Include a GenAI Collaboration Narrative covering prompting strategy, verification/refinement, output quality assessment, and how assistance improved final quality.
3. Add `docs/system-design.md` with:
   - Architecture diagram for React client, Express API, MongoDB, JWT boundary, and observability.
   - Component responsibilities and lead/activity data model.
   - Inbox and activity logging data-flow walkthroughs.
   - Technology choices and justifications tied to the baseline.
   - A dedicated **Assumptions and Risks** section containing the assumptions above, tradeoffs, and future extension triggers.
   - Implemented observability (correlation IDs, sanitized request logs, error counts/duration) versus future monitoring/tracing options.
   - Dedicated GenAI design-assistance section.
4. Document the website-to-database ingestion boundary as pre-existing/out of scope: this tool consumes sample/existing leads but does not implement the dealership form or a new ingestion integration.

## Phase 5: Verify deliverables

1. Run server tests and client unit tests.
2. Run client lint and production build.
3. Smoke-test controlled login, sample lead inbox, direct detail URL reload, activity submission, persistence after reload, and invalid/unauthorized behavior.
4. Validate README commands from clean dependency installs and confirm `.env`, credentials, and dependency outputs are not committed.
5. Trace every requirement and documented assumption back to `docs/requiments.md` and verify no Blog terminology remains in the implemented product surface.

## Suggested implementation slices

1. Safe baseline migration, sample DB compatibility, and controlled login.
2. Lead model/schema mapping and API tests.
3. Lead controller/routes and app wiring.
4. Lead client, inbox/details, activity form, and component tests.
5. Observability hardening and documentation.
6. End-to-end validation and cleanup.

## Acceptance criteria

- With the assumed existing/sample database, authenticated salespeople can open an inbox containing all persisted leads.
- Selecting a lead, including by direct URL refresh, shows complete details and all follow-up activities in oldest-to-newest order.
- A salesperson can append a non-empty activity; server-generated metadata persists and appears after reload without losing concurrent additions.
- Invalid IDs/payloads and unauthenticated access return explicit 4xx responses and visible client errors.
- Public self-registration cannot expose leads, and test reset behavior requires explicit test-only conditions.
- Automated server and client tests cover the three core business requirements.
- Build, lint, run, seed/sample-data, and test instructions are documented and validated.
- The System Design Document contains the required architecture, data-flow, technology, observability, and GenAI sections plus an explicit assumptions-and-risks section.
