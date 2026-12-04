# Relay V2 — Product Analysis & Specification

> Written before any code. This is the "why", the personas, the job each role actually does, and the
> frozen contract the backend and frontend lanes implement in parallel.

---

## 1. What is wrong with V1

V1 is a CRUD screen with roles painted on. Concretely:

| Role | What they can actually do in V1 | What a real support org needs them to do |
|---|---|---|
| **Requester (USER)** | create a ticket, look at the global queue | track **their** tickets, reply, reopen, rate the resolution |
| **Agent (AGENT)** | nothing distinct — same list as everyone | see **their** queue, claim work, reply publicly, note internally, resolve |
| **Admin (ADMIN)** | everything, but no levers | set policy (SLA), watch compliance, balance load |

The missing concept is **the agent's job**. Without assignment ownership, response targets and a place to
record work, this is a form that writes to a database — not a support desk.

**The product thesis for V2:** *a support desk is a promise about response time, and a record of who did
what.* Everything below serves those two ideas.

---

## 2. Personas and their jobs

### Dana — requester (Role: USER)
- Raises a ticket when something breaks; usually not technical.
- Cares about: *did anyone pick it up, when will it be fixed, can I add information.*
- **Jobs:** create with enough context → follow status without asking → reply when asked → confirm the fix
  is good (or reopen).

### Sam — support agent (Role: AGENT)
- Works a queue, not a list. Needs to know what is **mine**, what is **late**, what is **next**.
- Cares about: noise reduction, one place to answer, not losing track.
- **Jobs:** claim unassigned work → see what is due first → reply to the requester → leave a private note
  for colleagues → resolve.

### Alex — support lead (Role: ADMIN)
- Accountable for the promise, not the ticket.
- Cares about: are we meeting SLA, who is overloaded, where is the backlog ageing.
- **Jobs:** define SLA per priority → see compliance → rebalance assignments → manage people and projects.

---

## 3. Feature set

### 3.1 SLA (the selling point)

A policy per priority defines **first response** and **resolution** targets in minutes.

| Priority | First response | Resolution |
|---|---|---|
| URGENT | 30 min | 4 h |
| HIGH | 2 h | 8 h |
| MEDIUM | 8 h | 48 h |
| LOW | 24 h | 5 days |

Every ticket derives `firstResponseDueAt` / `resolutionDueAt` from its priority at creation time (the policy
is snapshotted, so changing a policy never rewrites history). Breach state is computed, never stored stale:

- `ON_TRACK` — due date in the future
- `AT_RISK` — less than 25% of the window remains
- `BREACHED` — past due and the target was never met
- `MET` — responded / resolved inside the window

First response is stamped the first time an **AGENT or ADMIN** posts a **public** comment.

### 3.2 The agent workflow

- **Claim** — an agent can self-assign an unassigned ticket (one endpoint, idempotent).
- **Queue** — `GET /ticket/myQueue` returns tickets assigned to the caller, ordered by SLA due date.
- **Reply vs note** — comments carry `visibility: PUBLIC | INTERNAL`. Requesters never see INTERNAL.
- **Resolve** — status `FINISHED` sets `resolvedAt`; reopening clears it.

### 3.3 Requester self-service

- "My tickets" is the USER's landing page — created by them, not the global queue.
- They can reply on their own tickets, and rate a finished one.
- **Reopen** a resolved ticket within the client's lifetime, with an audit event.

### 3.4 Audit trail (the second selling point)

`TicketEvent` records what happened, when, by whom: created, status changed, assigned, commented,
reopened, rated. Rendered as a timeline on the ticket. This is what makes the tool defensible in an audit
and it is the difference between "we use a spreadsheet" and "we can prove what happened".

### 3.5 Reporting for the lead

- SLA compliance rate per priority.
- Average first response and resolution time.
- Open tickets per agent (load).
- Backlog ageing buckets (0–1d, 1–3d, 3–7d, 7d+).

### 3.6 CSAT

A finished ticket can be rated 1–5 with an optional comment, once, by its creator. Feeds a satisfaction
average on the dashboard.

---

## 4. Explicit non-goals for V2

Attachments, email ingestion, real-time websockets, multi-tenancy, billing, i18n, mobile app. These are
deliberately out — each would double the surface and none is needed to demonstrate the product idea.

---

## 5. Data model changes (Flyway `V2__support_workflow.sql`)

```sql
-- SLA policy per priority (seeded, admin-editable)
sla_policies(id, priority unique, first_response_minutes int, resolution_minutes int, updated_at)

-- tickets: snapshot the targets, record the clock
ALTER TABLE tickets ADD COLUMN first_response_due_at  timestamptz;
ALTER TABLE tickets ADD COLUMN resolution_due_at      timestamptz;
ALTER TABLE tickets ADD COLUMN first_responded_at     timestamptz;
ALTER TABLE tickets ADD COLUMN resolved_at            timestamptz;
ALTER TABLE tickets ADD COLUMN reopened_count         int NOT NULL DEFAULT 0;
ALTER TABLE tickets ADD COLUMN archived               boolean NOT NULL DEFAULT false;

-- comments: public vs internal
ALTER TABLE comments ADD COLUMN visibility varchar(16) NOT NULL DEFAULT 'PUBLIC';

-- CSAT, one per ticket
ticket_feedback(id, ticket_id unique, rating int check 1..5, comment text, created_by, created_at)

-- audit trail
ticket_events(id, ticket_id, event_type, actor_id, from_value, to_value, metadata, created_at)
```

Indexes: `tickets(assigned_to_id, status)`, `tickets(resolution_due_at)`, `ticket_events(ticket_id, created_at)`.

---

## 6. Frozen API contract (additions)

All authenticated. Errors keep the existing `{timestamp,status,error,message,path}` shape.

### Tickets

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/ticket/myQueue` | — | assigned to me, not archived, ordered by `resolutionDueAt` asc nulls last |
| GET | `/ticket/myTickets` | — | created by me (existing path, now excludes archived) |
| POST | `/ticket/{id}/claim` | — | self-assign; 409 if already assigned to someone else |
| PATCH | `/ticket/{id}/status` | `{status}` | `FINISHED` sets `resolvedAt`; moving off `FINISHED` clears it |
| POST | `/ticket/{id}/reopen` | `{reason?}` | only the creator or an agent/admin; `FINISHED → OPEN`, `reopenedCount++`, event |
| DELETE | `/ticket/DeleteTicket/{id}` | — | now **archives** (soft delete) unless `?hard=true` and caller is ADMIN |
| GET | `/ticket/{id}/events` | — | audit timeline, oldest first |
| POST | `/ticket/{id}/feedback` | `{rating, comment?}` | creator only, ticket must be `FINISHED`, once (409 on repeat) |
| GET | `/ticket/reports` | — | see below |

`TicketDto` gains:

```json
{
  "firstResponseDueAt": "...", "resolutionDueAt": "...",
  "firstRespondedAt": null, "resolvedAt": null,
  "slaState": "ON_TRACK | AT_RISK | BREACHED | MET",
  "firstResponseSlaState": "ON_TRACK | AT_RISK | BREACHED | MET",
  "reopenedCount": 0,
  "archived": false,
  "rating": null,
  "visibilitySummary": { "publicComments": 2, "internalNotes": 1 }
}
```

### Comments

`POST /ticket/{id}/comments` body becomes `{content, visibility?}` where `visibility` is `PUBLIC`
(default) or `INTERNAL`. **A USER may only post PUBLIC.** `GET /ticket/{id}/comments` filters out
`INTERNAL` comments for the ticket's creator and for USERs.

`CommentDto` gains `visibility`, `authorRole`.

### SLA administration

| Method | Path | Auth | Body |
|---|---|---|---|
| GET | `/sla/policies` | any authenticated | — |
| PUT | `/sla/policies/{priority}` | ADMIN | `{firstResponseMinutes, resolutionMinutes}` |

### Reports

`GET /ticket/reports` (AGENT or ADMIN):

```json
{
  "slaCompliance": { "URGENT": 0.95, "HIGH": 0.88, "MEDIUM": 0.92, "LOW": 0.97 },
  "avgFirstResponseMinutes": 42,
  "avgResolutionMinutes": 380,
  "openPerAgent": [ { "agentId": 2, "name": "agent1", "open": 4 } ],
  "backlogAgeing": [ { "bucket": "0-1d", "count": 3 }, { "bucket": "1-3d", "count": 1 } ],
  "csatAverage": 4.4,
  "csatResponses": 12
}
```

---

## 7. Role landing pages

`/` renders by role from `GET /user/me`:

| Role | Landing |
|---|---|
| USER | **My tickets** — create, status, "needs your reply" indicator |
| AGENT | **My queue** — due-first, claim unassigned, at-risk badge |
| ADMIN | **Overview** — SLA compliance, load, ageing, plus the existing KPIs |

---

## 8. Definition of done

- Flyway `V2` applies on a clean database **and** on the existing one.
- Every new endpoint has an integration test, including the negative cases (role, ownership, repeat rating).
- `clean verify` green; frontend `tsc`, `lint`, `build` green.
- Docker stack healthy; a browser walkthrough per role passes.
- `README` and the contract document updated.

---

## 9. Sequencing

1. Backend: schema, entities, SLA calculation, events, endpoints, tests.
2. Frontend: role landing, queue, detail (reply/note/timeline/CSAT), admin SLA + reports.
3. Verification: tests, containers, browser per role.
