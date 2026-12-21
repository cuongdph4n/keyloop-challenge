# Sales Lead Management Tool: Version 3

## Purpose

Version 3 is the final security, privacy, and operational-readiness check before releasing the MVP. Its goal is to remove known exploitable risks, protect customer and salesperson data, and establish evidence that the application can be safely run with real demonstration or pilot data.

This version does not add new CRM business features. It hardens and verifies the existing Version 2 functionality.

## Pre-release security findings

The audit was performed as a static review of the Version 2 code and documentation. Live deployment settings, Atlas configuration, production secrets, TLS termination, and the current npm advisory database could not be verified in this review.

The codebase now implements the P0 application fixes: primitive-only login queries with Mongoose filter sanitization, and reassignment-aware authorization on final lead reads and updates. Seeded users use separate passwords, and configuration startup rejects missing/short secrets and overlapping development/test databases. The HTTP reset route remains test-only and is backed by the dedicated, isolated test database. The P1 deployment and privacy items are not implemented and are listed as accepted residual risks and future work.

Version 3 also addresses two release reliability issues found during manual review:

- **Expired JWT handling:** API requests now share one Axios client. A `401` from an authenticated endpoint clears the stored session and in-memory token, redirects to `/login`, and displays a session-expired message. A failed login remains on the login page.
- **Database outage handling:** client requests time out after 15 seconds, MongoDB server selection waits at most 10 seconds, socket operations wait at most 15 seconds, Mongoose command buffering is disabled, and database/network failures return `503`. Loading states therefore terminate with a visible retry message instead of remaining indefinitely.

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | HIGH | `server/controllers/login.js` | 7-11 | Login accepts a non-string Mongoose query value. A query-selector payload can bypass exact username matching. Because seeded users share one password, this can enable manager impersonation. | 10/10 |
| 2 | MEDIUM (defense-in-depth) | `server/app.js` | 34-36 (Version 2) | A test-mode reset endpoint deletes all test records without authentication. It is not a production path and is retained for test tooling; `TEST_MONGODB_URI` must remain isolated from development and pilot data. | 9/10 |
| 3 | MEDIUM | `server/controllers/leads.js` | 61-66, 95-138 | Ownership is checked separately from the final read/update. A reassignment race can allow a formerly assigned salesperson to read lead data or append an activity. | 8/10 |

## Additional Version 3 fixes

| Fix | Behavior | Verification |
| --- | --- | --- |
| Expired session | Any non-login API `401` clears `loggedLeadAppUser`, resets the bearer token and user state, and redirects to `/login`. | Log in, shorten JWT expiry temporarily, wait for expiry, then request the inbox or a lead. |
| MongoDB timeout | Client and database operations have bounded timeouts; database/network failures become a `503` and are displayed as an error. | Stop or block database access, then open the inbox or submit a request and verify loading ends within the configured timeout. |
| Confirmation safety | A reusable dialog confirms lead creation, assignment changes, activity/stage changes, and logout. It prevents duplicate submissions while pending and keeps its content stable during the close transition. | Cancel each action and verify no API call occurs; confirm each action and verify it runs once. |
| Closed-lead assignment | Managers see the assignee as read-only text for closed leads, and the client does not fetch salesperson options that cannot be used. | Open a closed lead as a manager and verify no assignment combobox or salesperson-list request is present. |
| Assignment load errors | Failure to load the manager's salesperson list is surfaced through the common API error message instead of being silently ignored. | Force the salesperson endpoint to fail and verify the page displays the API or fallback error. |
| Repeatable API smoke tests | VS Code REST Client collections cover login, authorization, lead creation/details, assignment, activities, stage transitions, and the isolated test reset route. Shared values are configured without committed credentials. | Run the requests against local/test services and confirm expected success and 4xx responses. Automated Supertest/Vitest suites remain required release evidence. |

## Version 3 goals

### 1. Make authentication resistant to invalid input

- Require login `username` and `password` to be primitive strings.
- Query users only by an exact validated username.
- Enable Mongoose query-filter sanitization as defense in depth.
- Give each seeded account a separate credential.
- Prohibit demo seeding in production.
- Verify that object, array, `$regex`, `$ne`, `$in`, and nested-object payloads cannot authenticate.

### 2. Keep test data isolated

- Use a dedicated `TEST_MONGODB_URI` for all test execution.
- Fail startup when production and test MongoDB database identities are the same.
- Keep test-only destructive behavior out of externally deployed application routes where practical.
- Verify that the test environment cannot point at the development or pilot database.

### 3. Enforce authorization atomically

- Include salesperson ownership in the final lead read and update predicates.
- Preserve assignment authorization alongside the optimistic status predicate during an activity or stage update.
- Return consistent not-found or conflict responses when ownership or stage state changes concurrently.
- Add deterministic reassignment-race tests proving that a previous assignee cannot read or mutate the lead.

### 4. Harden token and browser session handling

- Evaluate moving the bearer token from persistent browser `localStorage` to a `Secure`, `HttpOnly`, `SameSite` cookie.
- If cookie authentication is introduced, add CSRF protection.
- Test expired, malformed, wrong-algorithm, tampered, and deleted-user tokens.
- Verify logout removes usable client credentials and stale data is cleared.

### 5. Protect lead and activity privacy

Customer email, phone, website messages, and free-form activity notes are personal data. Before launch:

- Document the purpose and lawful/business basis for collecting and retaining each field.
- Define retention periods and deletion/correction procedures for users, leads, activities, logs, and backups.
- Limit data returned by list and assignment endpoints to fields needed by the current role.
- Confirm that logs never contain passwords, JWTs, request bodies, contact details, or activity notes.
- Restrict production database, Atlas, seed, and backup access to least privilege.
- Document a process for handling a data export, correction, deletion, or security-incident request.

### 6. Validate deployment security

- Require HTTPS and configure HSTS at the deployment edge.
- Add CSP and appropriate security headers through the reverse proxy or a trusted Express middleware.
- Configure CORS explicitly if the client is ever hosted on another origin.
- Configure rate limiting or equivalent abuse controls for login.
- Confirm MongoDB Atlas network access, database users, encryption, backups, and restore procedures.
- Ensure `.env` values, connection strings, JWT secrets, and seed passwords are never committed or logged.

### 7. Establish dependency and release checks

- Run npm vulnerability and license scanning against the committed lockfiles.
- Record test, lint, and production build results in the release evidence.
- Add a role and endpoint authorization matrix.
- Smoke-test login, inbox visibility, assignment, activity logging, stage transitions, and logout using separate manager and salesperson accounts.
- Add a release checklist showing that all P0 findings are resolved and no P1 privacy gap is knowingly accepted without an owner and mitigation.

## Release gates

### P0: must be resolved before MVP launch

1. Fix login query-selector injection and type validation. **Done in code; tests added.**
2. Replace shared seeded credentials with separate credentials and rotate existing demo secrets. **Seed done; rotating the existing Atlas credentials and `.env` secrets is a manual step for the author.**
3. Enforce ownership in final lead read/update predicates. **Done in code; reassignment test added.**
4. Fail startup for missing/unsafe secrets or overlapping production/test databases. **Done in code; the database-identity comparison is tested.**
5. Run and record the full test suite, lint, build, and security regression tests. **Not yet recorded; the author runs these manually.**

### P1: must be resolved or explicitly accepted with a named mitigation

For this time-boxed MVP, none of the P1 items below is implemented. They are documented as accepted residual risks and as future work, not as delivered scope.


1. Harden session storage and CSRF handling where applicable.
2. Configure and verify HTTPS, security headers, CSP, and rate limiting.
3. Verify Atlas IAM, network access, encryption, backups, restore, and log retention.
4. Document and test retention, correction, deletion, and privacy-request procedures.
5. Run dependency vulnerability and license checks.

## Security regression tests

Covered: login operator injection and invalid type payloads, loss of access after reassignment, and the database-identity comparison.

Still missing:

- Tampered, expired, malformed, wrong-algorithm, and deleted-user JWTs.
- Role matrix for every endpoint and HTTP method.
- A status change racing with an ownership change in the atomic update.
- A check that the reset route is not mounted outside `NODE_ENV=test`.
- User serialization never exposing `passwordHash`.
- Request logs never exposing secrets or personal/customer data.
- Invalid and oversized lead/contact/activity inputs.
- Token expiry, logout, reassignment, and stale-client-data behavior.

## Controls already present

- Passwords are hashed with bcrypt.
- Password hashes are excluded from serialized users.
- JWT validation uses HS256 and one-hour expiry.
- User roles are loaded from MongoDB on requests rather than trusted solely from token claims.
- Manager operations and salesperson lead visibility are enforced on the server.
- Inaccessible lead IDs return 404.
- React renders customer data as text without `dangerouslySetInnerHTML`.
- Request logs omit request bodies, bearer tokens, and customer data.
- `.env`, dependency outputs, build output, and coverage are ignored.
- Dependency lockfiles include exact package integrity metadata.

## Definition of done

Version 3 is complete when all P0 release gates are fixed and verified, P1 items are implemented or explicitly documented as accepted residual risks, the security regression tests pass, the privacy and deployment controls have owners, and the final README/System Design Document reflects the actual pre-release configuration.
