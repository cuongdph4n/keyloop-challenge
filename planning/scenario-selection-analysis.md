# Scenario Selection Analysis

## Section 1: Initial Analysis

**Model:** MAI Code 2

### Requirements Considered

The exercise requires:

1. A system design document containing:
   - an architecture diagram;
   - component descriptions;
   - data-flow explanation;
   - technology choices and justifications;
   - an observability strategy;
   - a section explaining the use of GenAI during design.

2. A working service implementation:
   - either frontend or backend must be fully implemented;
   - the other layer may be mocked or stubbed;
   - the solution must include a Git repository;
   - the repository must include a README with build, run, and test instructions;
   - the README must include an AI Collaboration Narrative;
   - the solution must include tests for core business logic.

3. A 5–10 minute video covering:
   - an introduction and scenario choice;
   - system design and implementation highlights;
   - a 1–2 minute AI collaboration summary;
   - an application demonstration;
   - lessons learned and challenges.

### Scenario Summary

#### Scenario A: The Unified Service Scheduler

The user requests a service appointment for a vehicle at a dealership and desired time. The application must:

- verify that a service bay is available for the full duration;
- verify that a qualified technician is available for the full duration;
- persist an appointment associating the customer, vehicle, technician, and service bay.

#### Scenario B: The Intelligent Inventory Dashboard

The application must:

- display a filterable inventory list;
- identify vehicles held in inventory for more than 90 days;
- allow a manager to persist a status or proposed action for an aging vehicle.

#### Scenario C: The Sales Lead Management Tool

The application must:

- display an inbox of incoming sales leads;
- display full lead details and a chronological follow-up history;
- allow a salesperson to persist a new follow-up activity.

#### Scenario D: The Unified Document Viewer

The application must:

- search for a vehicle by VIN;
- call a mocked Sales System API and Service System API in parallel;
- return a consolidated document list that identifies each source system.

### Initial Ranking

| Rank | Scenario | Ease / speed | Main risk |
|---:|---|---|---|
| 1 | **C – Sales Lead Management** | Very easy | A simple implementation may look too basic |
| 2 | **B – Inventory Dashboard** | Easy | Filtering, aging calculations, and dashboard design add work |
| 3 | **D – Document Viewer** | Moderate | Parallel API aggregation and partial-failure behavior |
| 4 | **A – Service Scheduler** | Hard | Resource overlap, qualifications, and concurrency |

### Initial Recommendation

The initial recommendation was **Scenario C — Sales Lead Management Tool**, implemented as a polished **React + TypeScript frontend**.

This scenario offered the best initial balance of:

- fast implementation;
- low implementation risk;
- clear acceptance-criteria coverage;
- a visual and easy-to-follow demonstration;
- straightforward persistence;
- simple user-oriented testing;
- enough scope for architecture and observability discussion.

### Proposed Scenario C Implementation

#### Frontend Features

- searchable and filterable lead inbox;
- lead-detail page or split view;
- customer and vehicle information;
- chronological follow-up timeline;
- persisted activity creation;
- form validation;
- loading, empty, and error states;
- responsive and accessible interface;
- realistic demonstration data.

#### Suggested Technologies

- React;
- TypeScript;
- Vite;
- TanStack Query;
- JSON Server or another HTTP mock;
- Vitest;
- React Testing Library.

#### Initial Architecture

```text
React UI
  |-- Lead Inbox
  |-- Lead Details
  |-- Activity Timeline
  |-- Activity Form
       |
       v
Lead Service / Repository Abstraction
       |
       v
Mock HTTP API
       |
       v
Persistent JSON or in-memory seed data
```

#### Suggested API Contract

- `GET /leads`
- `GET /leads/{id}`
- `GET /leads/{id}/activities`
- `POST /leads/{id}/activities`

#### Testing Strategy

The initial proposed test suite included:

- filtering leads;
- displaying lead details;
- creating a follow-up activity;
- sorting activities chronologically;
- retaining an activity after refresh;
- displaying validation and error states.

#### Video Plan

| Time | Topic |
|---|---|
| 0:00–0:45 | Introduction and scenario |
| 0:45–2:30 | Architecture and technology choices |
| 2:30–5:30 | Application demonstration |
| 5:30–7:00 | Tests, observability, and future backend |
| 7:00–8:30 | AI collaboration story |
| 8:30–9:30 | Challenges and learning |

---

## Section 2: Independent Rubber-Duck Review

**Model:** Claude Sonnet 5.5

**Review method:** `/rubber-duck` command  
**Purpose:** Independently critique and cross-check the initial recommendation using another model specialized in reasoning about the approach, assumptions, tradeoffs, risks, and deliverable quality.

The independent review agreed that Scenario C is a defensible and safe choice, but challenged whether it is truly the fastest, easiest, and highest-quality option.

### Key Critique

#### 1. Scenario C Has Limited Domain Logic

Scenario C has little natural business logic beyond filtering, validation, and activity ordering. This creates a rubric risk because the deliverables explicitly require tests that validate core business logic.

If Scenario C is selected, it should include a framework-independent domain layer with meaningful rules, such as:

- deterministic chronological ordering;
- handling equal timestamps;
- trimming and validating activity content;
- length limits;
- overdue follow-up identification;
- next-action sorting;
- server-generated IDs and timestamps;
- double-submit prevention.

Component tests should be limited, while the domain module should receive focused unit tests.

#### 2. Browser-Only Logging Is Too Weak for the Architecture

Structured browser logging, request timing, and request IDs do not provide sufficient end-to-end observability when the implemented layer uses only `localStorage`.

The recommended approach is:

- use a real HTTP mock instead of only `localStorage`;
- propagate request IDs or trace context;
- document future backend structured logging;
- define RED metrics: request rate, errors, and duration;
- define tracing across client and backend boundaries;
- clearly separate implemented behavior from designed production behavior.

#### 3. The UI Polish Could Consume Too Much Time

Responsive layout, accessibility, form states, validation, and visual polish can consume a large amount of time. The system design, AI narrative, tests, and video are equally important.

The UI should be time-boxed, preferably using:

- a mobile-first single-column layout;
- a lead list and detail view;
- a limited and consistent visual system;
- only the states required for a convincing demonstration.

#### 4. `localStorage` Makes Failure and Loading Behavior Artificial

An HTTP mock can demonstrate real asynchronous states more credibly. The review recommended:

- Express or Fastify, or a pinned JSON Server version;
- a one-command startup flow;
- seed-reset support;
- MSW or a fake repository for deterministic tests;
- a failure-injection mechanism for the demo;
- explicit handling for JSON Server persistence differences.

### Revised Scenario Comparison

| Scenario | Business-logic depth | Speed | Demonstration quality | Main concern |
|---|---|---|---|---|
| A — Scheduler | Highest | Slowest | Good with Swagger or a small harness | Concurrency and double-booking |
| B — Inventory | Medium | Fast | Strong dashboard | Date-boundary correctness |
| C — Leads | Lowest | Medium | Best visual demo | Limited domain logic and UI scope creep |
| D — Documents | High per line of code | Fast | Strong technical backend demo | Must handle partial failures and resilience |

### Rubber-Duck Recommendation

The rubber-duck review revised the recommendation:

- **Best for a polished visual demonstration:** Scenario C frontend.
- **Best for fastest meaningful technical depth:** Scenario D backend.
- **Best for the highest technical ceiling:** Scenario A backend.

The recommended overall choice for a **fast and technically impressive submission** is **Scenario D**, implemented as a backend service.

### Why Scenario D May Score Better

A compact Scenario D backend can demonstrate:

- parallel upstream API calls;
- `Promise.allSettled` or equivalent partial-failure handling;
- timeouts;
- VIN validation and normalization;
- deterministic document merging;
- source labeling;
- per-upstream latency;
- request correlation;
- useful resilience tests.

A strong demonstration can show that total execution time approaches the slower upstream API's duration rather than the sum of both durations.

### If Scenario C Is Kept

The review recommends these improvements:

1. Use a real HTTP mock rather than only `localStorage`.
2. Add a framework-independent domain layer.
3. Unit-test activity ordering, tie-breaking, validation, and duplicate-submission prevention.
4. Use an API repository interface so tests do not depend on a running server.
5. Design a production backend in the system design document, including:
   - database;
   - authentication;
   - tenant scoping;
   - auditability;
   - end-to-end tracing.
6. Add OpenAPI documentation for the mocked backend.
7. Time-box visual polish.
8. Keep a running AI collaboration log with:
   - important prompts;
   - assumptions challenged;
   - incorrect AI suggestions rejected or corrected;
   - verification performed;
   - final human decisions.

### Final Crosscheck Conclusion

**Scenario C remains the safest choice if frontend polish and a visual demonstration match the student's strengths.**

**Scenario D is the stronger recommendation if the objective is to deliver a technically meaningful result quickly**, because it creates more substantial backend behavior and more credible observability and business-logic tests with a relatively small implementation.
