# Sales Lead Management Tool: Version 2

## Purpose

Builds on [Version 1](version-1.md) with roles, lead creation and assignment, and a staged follow-up workflow.

## Included

- Roles: manager and salesperson (seeded as `manager`, `sales1` and `sales2`; no public signup).
- The manager simulates the upstream feed by creating leads in the UI and assigning them.
- Salespeople see and update only their assigned leads; other leads return 404.
- Four stages: `new → contacted → qualified → closed`.
  - Forward one step, or close from any open stage; `closed` is final.
  - A note is optional for `contacted` and required for `qualified` and `closed`.
  - Stage and note rules are validated on the server; the client reads `allowedTransitions`.
- Stage changes are atomic and concurrent updates are rejected with 409.
- Activities record `fromStatus` and `toStatus`, shown in the history.

## Intentionally out of scope

Public website ingestion endpoint, public signup, teams or branches, notifications, reopening closed leads, and external observability.

## Data flow

1. The manager signs in, creates a lead, and optionally assigns it.
2. A salesperson signs in and sees their assigned leads.
3. In the lead details, they pick a stage (only allowed stages are listed) and enter a note.
4. `POST /api/leads/:id/activities` validates the transition and note, then appends the activity and updates the status in one write.

## Analysis and decisions

This section records the reasoning behind the version, from the requirements gap analysis through to the design choices.

### Requirements gap analysis

Version 1 was compared against [`requiments.md`](requiments.md).

- **Core requirements met:** lead inbox, lead details with a chronological activity log, and persisted activity logging, all behind JWT authentication.
- **Business logic gaps found:**
  - `status` existed but nothing could change it.
  - Activities were free text with no stage meaning.
  - `assignedTo` existed but nothing set it, so every salesperson saw every lead.
  - There was no way to create a lead; the demo depended on seeded data.
  - No pagination, filtering or duplicate-lead detection.
- **Deliverable gaps found:** no System Design Document, no GenAI narrative, and observability limited to request logging with no metrics or tracing.
- **Entities beyond User and Lead considered:** Customer, Vehicle or Inventory, Dealership or Branch, LeadSource or Campaign, Appointment, Role or Team, and an audit log. `Activity` already exists as an embedded subdocument.

### Scope decision: an MVP, not a full CRM

The task is time-boxed, so the goal is a demo-ready MVP with minimal setup. The extra entities were deliberately left out. The existing `User`, `Lead` and embedded `Activity` model is enough, and the entities above are future work.

Version 2 therefore spends its effort on the gaps that make the demo meaningful:

- **Lead creation:** a manager simulates the upstream website in the UI, which removes the dependency on seeded data and a separate ingestion service.
- **Roles:** a manager and a salesperson, which gives `assignedTo` a purpose.
- **Stage workflow:** which gives `status` a purpose and shows business rules in the code.

### Design decisions

| Question | Decision | Reasoning |
| --- | --- | --- |
| Roles | Manager creates and assigns leads; salesperson sees and updates only assigned leads | The simplest model that exercises both authorization and assignment |
| Stages | `new`, `contacted`, `qualified`, `closed` | Matches the existing `status` enum |
| Transitions | Forward one step, or close from any open stage; `closed` is final | Prevents skipping stages while still allowing a lead to be marked lost |
| Notes | Optional for `contacted`; required for `qualified` and `closed` | Early contact is routine, while qualifying and closing need a recorded reason |
| Demo users | One manager and two salespeople, no public signup | Two salespeople are enough to show that leads are scoped per person |

### Implementation choices

- **Single source of truth for rules:** stage rules live in `server/utils/leadStages.js`. The API returns each lead's `allowedTransitions`, including whether a note is required, so the UI renders from the server's answer and does not copy the rules.
- **Validation on the server:** the UI hides invalid stages, but the server validates the transition and the note independently.
- **Atomic stage change:** the status is matched in the update filter, so two concurrent changes cannot both succeed and the loser gets 409.
- **Hidden leads look missing:** a salesperson requesting another salesperson's lead receives 404 rather than 403, so lead existence is not revealed.
- **Activity history shows stage changes:** activities store `fromStatus` and `toStatus` alongside the note.

### Open decision: can a manager log follow-ups?

As built, no. The activities endpoint requires the `salesperson` role, and the manager's detail view is read-only apart from reassigning the lead. This follows the chosen role model, but it means a manager cannot step in if a salesperson is unavailable, except by reassigning the lead. Options considered:

1. Managers can log notes and change stages on any lead. This is a small server change and the form is then shown to both roles.
2. Managers can log notes only; stage changes stay with salespeople.

No change has been made yet.
