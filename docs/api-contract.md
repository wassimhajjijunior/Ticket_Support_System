# API Contract — Ticket Support System

Frozen contract between `app/` (Spring Boot) and `web/` (Next.js). Both sides implement against this.
Base URL: `http://localhost:8080`. All responses JSON. All protected routes need `Authorization: Bearer <jwt>`.

## Auth

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/auth/signup-workspace` | — | `{companyName,username,email,password}` | `201 {token}` |
| POST | `/auth/register` | — | `{username,email,password,phone,orgSlug}` | `200` plain text |
| POST | `/auth/login` | — | `{username,password}` | `200 {token}` |
| POST | `/auth/demo` | — | `{role: USER\|AGENT\|ADMIN}` | `200 {token}`, **demo profile only** (see Live demo) |

- `signup-workspace` creates a workspace (slug derived from `companyName`), its first `ADMIN`,
  a project `General` and the 4 default SLA policies, and returns that admin's token.
- `register` is the customer portal: it adds a `USER` to the workspace `orgSlug` (`404` if unknown).
- Usernames and emails are unique **across all workspaces** (login is by username) → `409`.
- Passwords: 8–255 chars (signup) → otherwise `400`.
- `login`: after **5 failed attempts per username + client IP within 15 min** → `429` with a
  `Retry-After` header (seconds), even when the password is correct. A successful login resets it.
  Tunable with `LOGIN_MAX_FAILURES` / `LOGIN_WINDOW` (ISO-8601 duration).
- The JWT carries `sub` (username), `org` (workspace id) and `role`.

## Workspaces

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/org/current` | yes | `{id,name,slug,portalPath}` — `portalPath` = `/p/{slug}` |
| GET | `/public/org/{slug}` | — | `{name,slug}` (`404` if unknown) |

**Every resource below is scoped to the caller's workspace.** An id that belongs to another
workspace behaves exactly like an id that does not exist (`404`), in paths and in request bodies
(`projectId`, `assigneeId`).

## Users

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| GET | `/user/me` | yes | — | `UserDto` |
| GET | `/user/all` | AGENT/ADMIN | — | `UserDto[]` |
| GET | `/user/agents` | yes | — | `UserDto[]` where role = AGENT |
| GET | `/user/{username}` | AGENT/ADMIN, or self | — | `UserDto` (otherwise `403`) |
| PUT | `/user/{id}` | owner or ADMIN | `{username,email,phone}` | `UserDto` |
| POST | `/user/admin/createUser` | **ADMIN only** | `{username,email,password,role,phone}` | `UserDto` |

`UserDto` = `{ id, username, email, role, phone, profileImagePath }`

Rules:
- A non-admin may update **only their own** record → otherwise `403`.
- `role` is **ignored** on update unless the caller is `ADMIN`. Never allow self-promotion.
- `password` is never returned.

## Projects

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| GET | `/project/allProjects` | yes | — | `{id,name}[]` |
| POST | `/project/create` | ADMIN | `{name}` | `{id,name}` |

## Tickets

`TicketDto` =
```json
{
  "id": 1,
  "title": "...",
  "description": "...",
  "status": "OPEN",
  "priority": "HIGH",
  "projectId": 1,
  "projectName": "Platform",
  "createdById": 2,
  "createdByName": "wassim",
  "assignedToId": 3,
  "assignedToName": "agent-one",
  "commentCount": 2,
  "createdAt": "2026-11-03T18:00:00Z",
  "updatedAt": "2026-11-03T18:00:00Z"
}
```

"Creator or staff" means the caller created the ticket or is AGENT/ADMIN. For anyone else the
ticket **does not exist** (`404`), so ids cannot be probed. Staff-only routes answer `403` to a USER.

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| GET | `/ticket/allTickets` | AGENT/ADMIN | — | `TicketDto[]` |
| GET | `/ticket/myTickets` | yes | — | `TicketDto[]` (created by me **or** assigned to me) |
| GET | `/ticket/myQueue` | yes | — | `TicketDto[]` |
| GET | `/ticket/search` | AGENT/ADMIN | query params, below | `Page<TicketDto>` |
| GET | `/ticket/TicketDetails/{id}` | creator or staff | — | `TicketDto` |
| POST | `/ticket/create` | yes | `{title,description,priority,projectId}` | `201 TicketDto` |
| PUT | `/ticket/TicketUpdate/{id}` | creator or staff | `{title,description,priority,projectId}` | `200 TicketDto` |
| PATCH | `/ticket/{id}/status` | AGENT/ADMIN | `{status}` | `200 TicketDto` |
| PATCH | `/ticket/{id}/assign` | AGENT/ADMIN | `{assigneeId}` (null to unassign) | `200 TicketDto` |
| POST | `/ticket/{id}/claim` | AGENT/ADMIN | — | `200 TicketDetailDto` |
| POST | `/ticket/{id}/reopen` | creator or staff | optional `{reason}` | `200 TicketDetailDto` |
| POST | `/ticket/{id}/feedback` | creator only (staff `403`) | `{rating 1-5, comment}` | `201 FeedbackDto` |
| GET | `/ticket/{id}/events` | creator or staff | — | `TicketEventDto[]` |
| DELETE | `/ticket/DeleteTicket/{id}` | creator or staff | — | `204`, archives; `?hard=true` deletes, ADMIN only |

- `status` ∈ `PENDING | OPEN | EXECUTED | FINISHED`
- `priority` ∈ `LOW | MEDIUM | HIGH | URGENT` (normalise on the server; accept any case)
- `create` auto-assigns the least-busy `AGENT` if one exists, otherwise leaves `assignedTo` null.
- `create` returns the created ticket — **never null**.

### `GET /ticket/search` (server-side queue)

| Param | Values | Default |
|---|---|---|
| `status` | one or more, comma-separated: `OPEN,EXECUTED` | all |
| `priority` | `LOW \| MEDIUM \| HIGH \| URGENT` (any case) | all |
| `q` | case-insensitive text in title or description; `42` or `#42` also matches ticket 42; `%` and `_` are literal; max 200 chars | — |
| `assignee` | `me` \| `none` \| a user id | anyone |
| `projectId` | project id | all |
| `page` | 0-based | `0` |
| `size` | 1–100 | `20` |
| `sort` | `createdAt \| updatedAt \| priority \| dueAt` + optional `,asc\|,desc`. `priority` sorts by severity (URGENT highest), `dueAt` is the resolution target | `createdAt,desc` |

Archived tickets are never returned. Invalid values return `400`.
**Known gap:** on PostgreSQL, `q` matches titles but not yet descriptions, because descriptions are
stored as large objects (`@Lob`, see PROGRESS 2026-12-25).
`Page<T>` = `{ content: T[], page, size, totalElements, totalPages }`. A page past the end
returns `content: []` with the real `totalElements`.

## Comments

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| GET | `/ticket/{id}/comments` | creator or staff | — | `CommentDto[]` oldest first |
| POST | `/ticket/{id}/comments` | creator or staff | `{content}` | `201 CommentDto` |

`CommentDto` = `{ id, ticketId, content, authorId, authorName, createdAt }`

## Stats

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/ticket/stats` | AGENT/ADMIN | see below |
| GET | `/ticket/reports` | AGENT/ADMIN | per-agent and SLA reports for the workspace |

```json
{
  "total": 24,
  "unassigned": 3,
  "byStatus":   { "PENDING": 1, "OPEN": 12, "EXECUTED": 6, "FINISHED": 5 },
  "byPriority": { "LOW": 4, "MEDIUM": 11, "HIGH": 7, "URGENT": 2 },
  "myOpen": 4,
  "last7Days": [ { "date": "2026-11-03", "created": 3, "closed": 1 } ]
}
```

## Dev bootstrap (fresh database)

`DevDataSeeder` runs on the `dev` profile (`@Profile("dev")`, idempotent) and creates, if absent,
inside the workspace **`demo`** ("Relay Demo", id 1; the V3 migration moved all pre-existing rows into it):

| User | Role | Password |
|---|---|---|
| `admin` | ADMIN | `SEED_ADMIN_PASSWORD` (default `admin123`) |
| `agent1` | AGENT | `SEED_AGENT_PASSWORD` (default `agent123`) |
| `agent2` | AGENT | `SEED_AGENT_PASSWORD` (default `agent123`) |

Plus one project, `Platform`. Override the passwords with env vars; never ship the defaults.

`application.properties` sets `spring.profiles.active=${SPRING_PROFILES_ACTIVE:dev}`, so a bare
`java -jar` is immediately usable. **A production deployment must set `SPRING_PROFILES_ACTIVE=prod`**,
which disables the seeder.

## Live demo (`demo` profile)

Enabled with `SPRING_PROFILES_ACTIVE=<runtime profile>,demo` (e.g. `prod,demo`). Without it,
`POST /auth/demo` is `404` and none of the rules below apply.

- **Data:** workspace `demo` holds 10 fictional accounts (1 admin, 3 agents, 6 customers,
  `@example.com`), 3 projects and 40 tickets spread over the last 30 days (one archived), with
  comments, internal notes, events, SLA met/at risk/breached and ratings. Seeded on first boot,
  restored every night (`DEMO_RESET_CRON`, default `0 0 3 * * *` UTC).
- **Entry:** `POST /auth/demo {role}` returns a token for `demo.customer` (USER), `demo.agent`
  or `demo.admin`. The accounts have random passwords, so `/auth/login` cannot be used for them.
  `503` if the demo workspace is not ready.
- **Guardrails** (`403`, message says to create your own workspace): editing or creating
  accounts, permanent deletion (`?hard=true`; archiving works), `POST /auth/register` into `demo`.
  Everything else (tickets, comments, assignment, status, SLA settings, archive) works and is reset nightly.
- **Safety:** the reset never deletes users, only touches workspace `demo`, and refuses to run if
  that workspace holds a ticket opened by a non-demo account (real data from before V3).

## Health & metrics

| Path | Auth |
|---|---|
| `/actuator/health` | public |
| `/actuator/health/liveness` | public |
| `/actuator/health/readiness` | public |
| `/actuator/prometheus` | public (scraped by Prometheus) |

## Error format

All 4xx/5xx return:
```json
{ "timestamp": "...", "status": 404, "error": "Not Found", "message": "Ticket 42 not found", "path": "/ticket/TicketDetails/42" }
```

| Code | When |
|---|---|
| 400 | validation failure |
| 401 | missing/invalid/expired token |
| 403 | authenticated but the **action** is not allowed for your role |
| 404 | entity missing, in another workspace, or a ticket you may not see |
| 409 | duplicate username or email |
| 429 | too many failed logins; see `Retry-After` |
| 503 | live demo not ready (`/auth/demo` only) |
| 500 | unexpected (never leak a stack trace) |

## Frontend rules

- Base URL: `NEXT_PUBLIC_API_URL || "/api"` (dev rewrite + ingress handle the rest).
- 401 anywhere → clear token, redirect to `/login`.
- Never send `role` in an update payload.
- The UI must not display data it cannot fetch: no hardcoded dashboards, agents, or metrics.
