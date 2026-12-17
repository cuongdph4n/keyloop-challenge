# Sales Lead Management Tool: Version 1

## Purpose

Version 1 is the first usable implementation of Scenario C. It is based on the baseline React/Vite + Express/Mongoose architecture and the assumptions documented in [`plan.md`](plan.md), while replacing the baseline Blog domain rather than copying it into the final product.

## Included

- JWT-protected salesperson login.
- Lead inbox ordered by newest received lead.
- Direct lead detail route with complete available data.
- Chronological follow-up activity history.
- Form for persisting a new follow-up activity.
- MongoDB Lead model with embedded activity subdocuments.
- Atomic activity appends that associate the authenticated salesperson.
- Sanitized request logging with correlation ID, status, and duration.
- Controlled, idempotent demo data seed.
- Focused server and client tests for the core requirements.

## Intentionally out of scope

This version assumes leads already exist in MongoDB from the dealership website or another upstream system. It does not create a website lead-ingestion endpoint, a public signup flow, role-based authorization, assignment workflows, real-time notifications, or an external observability platform.

## Baseline adaptation

The version keeps the baseline's client/server layout, Material UI, React Router, Axios, JWT authentication, Mongoose persistence, Supertest, and Vitest tooling. Blog models, routes, screens, tests, and request fixtures are removed.

## Core data flow

1. The salesperson authenticates through `/api/login`.
2. The client stores the JWT locally and loads `GET /api/leads`.
3. Selecting an inbox item loads `GET /api/leads/:id`.
4. Logging a follow-up calls `POST /api/leads/:id/activities`.
5. The API atomically appends the activity with server time and salesperson identity.
6. The updated lead and chronological history are returned to the client.

## Known next steps

- Add broader client tests for errors, direct reloads, and duplicate-submission behavior.
- Add a database compatibility adapter after inspecting real sample records.
- Define production observability sinks and retention.
- Consider lead assignment and role-based permissions in a later version.
