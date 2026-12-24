# 03 — Authorization and multi-tenancy

> **Status:** ✅ written & verified on 2026-12-24.
> 10 unit + 68 integration tests green (`./mvnw -B -ntp clean verify`, 1 min 01 s).
> The V3 migration was applied to a real PostgreSQL 16 database that already held data (0.19 s).

---

## 1. What we built

Relay is no longer one shared help desk. Every company that signs up gets its own **workspace**
(an `organization`). Its admins, agents, customers, tickets, comments, SLA policies and reports
are invisible to every other workspace. Inside a workspace, a customer only sees the tickets they
opened. Repeated wrong passwords are slowed down with a 429.

## 2. Why it exists

The audit found a real hole, not a theoretical one. A normal customer account (`mallory`) ran
these calls against another customer's (`alice`'s) ticket, and **every one of them succeeded**:

| Call by mallory | Before | After |
|---|---|---|
| `GET /ticket/allTickets` (every ticket) | 200 | 403 |
| `GET /user/all` (emails, phones) | 200 | 403 |
| `GET /ticket/TicketDetails/{alice}` | 200 | 404 |
| comments / events of alice's ticket | 200 | 404 |
| comment on it | 201 | 404 |
| edit it | 200 | 404 |
| reassign it / close it | 200 | 403 |
| archive it | 204 | 404 |

The name for this bug class is **IDOR — Insecure Direct Object Reference**: the server checks
*who you are* (authentication) but not *whether this object is yours* (authorization). It is
in the OWASP API Top 10 as **API1: Broken Object Level Authorization**, the most common API flaw.

The second reason is the product: "create an account" now means "create your company's
workspace", which only works if workspaces are isolated.

## 3. The decision

### Where does tenant isolation live?

| Option | How | For | Against |
|---|---|---|---|
| Database per tenant | one DB each | strongest isolation | one Flyway run, pool and backup per customer; absurd for a free tier |
| Schema per tenant | `SET search_path` per request | strong, easy per-tenant export | migrations × N schemas; connection pools get complicated |
| PostgreSQL Row-Level Security | policies + `SET app.tenant` | enforced inside the DB | needs a session variable on every borrowed connection; H2 tests can't run it |
| **Discriminator column + Hibernate `@TenantId`** | `organization_id` on every row, filter added by the ORM | one schema, one migration, works in tests | a native SQL query would bypass it |

**Chosen:** discriminator column with `@TenantId`, **plus** database constraints as a second wall
(section 4.4). It is the standard design for a SaaS with many small tenants. Its known weakness
(native SQL bypasses the ORM filter) is covered by "no native queries" and by the composite
foreign keys.

### 404 or 403 for someone else's ticket?

**404.** A 403 says "this exists, but not for you", which lets an attacker count tickets by trying
ids 1, 2, 3… A 404 is identical to "never existed". Staff-only *actions* (change status, assign)
still return 403, because the caller already knows the ticket exists.

### What happens when nobody is logged in?

The resolver returns `-1`, a workspace id that matches no row (**fail closed**). The other
possible default — "no user means see everything" — would turn every forgotten code path into a
data leak.

### Rate limiting

In-memory, per `username|client IP`, 5 failures per 15 minutes. Accepted trade-off: each API
replica counts separately, so with 2 replicas an attacker gets 10 tries. That is still a hard
ceiling; Redis is the upgrade if it ever matters.

## 4. How it works

### 4.1 Every tenant-owned entity carries the workspace id

```java
@TenantId                                                   // Hibernate fills and filters it
@Column(name = "organization_id", nullable = false, updatable = false)
private Long organizationId;                                // a row can never change workspace
```

On `users, projects, tickets, comments, ticket_events, ticket_feedback, sla_policies`.
`@TenantId` does three things automatically:

1. **inserts** — sets the column to the current workspace;
2. **queries** — adds `where organization_id = ?` to every JPQL / Criteria query;
3. **load by id** — `findById` is filtered too. This was checked in the Hibernate 6.6 bytecode:
   the tenant filter is built with `applyToLoadByKey = true`. That is why
   `ticketRepository.findById(idFromAnotherWorkspace)` returns empty → 404.

### 4.2 Telling Hibernate the current workspace — `security/TenantResolver.java`

```java
public Long resolveCurrentTenantIdentifier() {
    if (TenantContext.isSystem()) return ROOT;              // 0  → no filter (sign-up, seeding)
    if (auth.getPrincipal() instanceof AppUserPrincipal p)
        return p.organizationId();                          // the logged-in user's workspace
    return NO_TENANT;                                       // -1 → matches nothing: fail closed
}
public boolean isRoot(Long id) { return ROOT.equals(id); }
```

Registered with a `HibernatePropertiesCustomizer` (`hibernate.tenant_identifier_resolver`).
`AppUserPrincipal` is built at login and on every request by `CustomUserDetailsService`, so the
workspace id is known without an extra query.

### 4.3 The one subtle part: "system" work — `security/SystemTenant.java`

Login, sign-up and seeding run **before** any workspace is known. They need to see across workspaces.

```java
transactionTemplate.setPropagationBehavior(PROPAGATION_REQUIRES_NEW);
public <T> T call(Supplier<T> work) {
    boolean previous = TenantContext.enterSystem();
    try { return transactionTemplate.execute(s -> work.get()); }
    finally { TenantContext.restore(previous); }
}
```

**Why `REQUIRES_NEW`:** Hibernate asks for the tenant **when a session opens**, and Spring opens
the session **when a transaction begins**. If system code joined the caller's transaction, the
session would already be bound to the caller's workspace, and the switch would silently do
nothing. A new transaction means a new session, opened after the flag is set.

`TenantContext` is package-private, so `SystemTenant` is the only way to turn the filter off.

### 4.4 The second wall: the database — `V3__organizations.sql`

```sql
ALTER TABLE tickets  ADD CONSTRAINT uq_tickets_id_org UNIQUE (id, organization_id);
ALTER TABLE comments ADD CONSTRAINT fk_comments_ticket_same_org
    FOREIGN KEY (ticket_id, organization_id) REFERENCES tickets (id, organization_id);
```

A **composite foreign key** says "the comment's (ticket, workspace) pair must exist in tickets".
A comment pointing at a ticket of another workspace is rejected by PostgreSQL itself, even if a
future bug bypassed Hibernate. Tested against the real database:

```
ERROR: insert or update on table "comments" violates foreign key constraint "fk_comments_ticket_same_org"
DETAIL: Key (ticket_id, organization_id)=(1, 2) is not present in table "tickets".
```

The migration also:
- backfills existing rows into workspace 1 (`Relay Demo`, slug `demo`)
- drops the default, so new rows must name a workspace
- makes `projects.name` and `sla_policies.priority` unique **per workspace**

### 4.5 Ownership inside a workspace — `service/TicketAccess.java`

```java
public Ticket readable(Long ticketId, User caller) {
    Ticket ticket = ticketRepository.findById(ticketId)      // other workspace → empty
            .orElseThrow(() -> notFound(ticketId));
    if (!isStaff(caller) && !isCreator(ticket, caller))      // other customer → same 404
        throw notFound(ticketId);
    return ticket;
}
```

Every ticket endpoint goes through this one method, instead of each endpoint having its own check
(which is how the original bug happened: the checks were simply missing). Staff-only endpoints
also carry `@PreAuthorize("hasAnyRole('AGENT','ADMIN')")` on the controller.

### 4.6 Sign-up and the customer portal

| Endpoint | Who | What |
|---|---|---|
| `POST /auth/signup-workspace` | anyone | creates the workspace + ADMIN + project "General" + 4 default SLA policies; returns a JWT |
| `GET /public/org/{slug}` | anyone | name and slug only — what the portal page shows |
| `POST /auth/register` (+ `orgSlug`) | anyone | a customer joins that workspace as USER |
| `GET /org/current` | logged in | your workspace + `portalPath` (`/p/{slug}`) to share with customers |

Slugs are made from the company name (`"Café Société & Co."` → `cafe-societe-co`), never reuse a
reserved word (`demo`, `app`, `api`…), and get `-2`, `-3`… on collision.

### 4.7 Login limiter — `security/LoginRateLimiter.java`

Before authenticating: if the key has ≥ 5 failures in the current 15-minute window, the server
returns **429** with `Retry-After`. That happens **even with the right password**, otherwise the
limiter would tell an attacker when they had guessed correctly. A successful login resets the
counter.

`server.forward-headers-strategy=native` makes Tomcat's `RemoteIpValve` read `X-Forwarded-For`
when the direct peer is a private-network proxy (the AWS load balancer). Without it, every user
would appear to have the load balancer's IP and share one counter.

**Caveat, closed in M5:** with CloudFront in front, the header is `client, cloudfront-edge`.
The valve walks it right to left and stops at the first IP it does not trust, which is the
CloudFront edge. That is better than one shared counter, but it is not the visitor. The M5 fix is
to have CloudFront send `CloudFront-Viewer-Address` and read the client IP from it, because only
our own CloudFront can reach the ALB.

## 5. Do it yourself

```powershell
cd app; .\mvnw.cmd -B -ntp clean verify          # expect: Tests run: 68 ... BUILD SUCCESS
```

The isolation proof lives in four test classes:

| Test | Proves |
|---|---|
| `TenantIsolationIT` | 10 different calls on workspace A's ticket by workspace B's admin → all 404; lists, pickers, stats, reports and SLA are per workspace; auto-assignment never picks another workspace's agent; no-login query returns nothing |
| `TicketOwnershipIT` | the mallory/alice table from section 2 |
| `SignupIT` | sign-up, slug rules, portal join, validation |
| `LoginRateLimitIT` + `LoginRateLimiterTest` | 6th attempt → 429, window and reset rules |

Upgrade test on real PostgreSQL (what was done on 2026-12-24):
1. Start the **pre-tenancy** build, create a user, a ticket, a comment and a rating.
2. Start the new build. Flyway logs `Successfully applied 1 migration ... now at version v3 (00:00.19)`.
3. Old logins still work. The old ticket keeps its comment, its 5 events and its rating. A new
   workspace sees 0 tickets and gets 404 on the old ticket.

## 6. Really ready

- [x] Object-level checks on every ticket endpoint, in one place
- [x] Cross-workspace isolation tested through the HTTP API, not just repositories
- [x] DB-level guard against mixed-workspace rows (composite FKs)
- [x] Fail-closed default with no login
- [x] Brute-force ceiling on login
- [ ] **Deferred:** short access token (15 min) + rotating refresh token. Today a JWT lives 1 h
      and cannot be revoked. Next security step.
- [ ] **Deferred:** UUIDs instead of sequential ticket ids. Isolation already makes guessing
      useless, but sequential ids still leak volume ("ticket #4123").
- [ ] **Deferred:** shared (Redis) rate-limit store for many replicas.
- [ ] **Deferred:** composite FKs for `tickets.user_id / assigned_to_id → users`. The application
      enforces it today (`TenantIsolationIT.crossWorkspaceReferencesInRequestBodiesAreRejected`).

## 7. Break it

| Inject | Expected symptom | How you find the cause |
|---|---|---|
| Delete `@TenantId` from `Ticket` | `TenantIsolationIT` fails: workspace B sees A's ticket | read which of the 10 probes returned 200 |
| In `SystemTenant`, use `PROPAGATION_REQUIRED` | login of any user fails with 401 when called inside an existing transaction | debug `TenantResolver`: it is called once per *session*, not per query |
| Make `TenantResolver` return `ROOT` when nobody is logged in | `queriesWithoutLoginOrSystemScopeSeeNothing` fails | the "fail closed" principle in one test |
| Replace `readable()` with `findById()` in `CommentService` | `TicketOwnershipIT` fails: mallory reads alice's comments | this is exactly the original bug |
| `INSERT` a comment with another `organization_id` in psql | `fk_comments_ticket_same_org` violation | the DB wall works without Java |

## 8. Interview practice

**Q: How do you isolate tenants in your SaaS?**
- *One-liner:* "One shared schema with an `organization_id` on every row. Hibernate's `@TenantId`
  filters every query by the logged-in user's workspace, and composite foreign keys stop
  PostgreSQL from storing a row that mixes two workspaces."
- *Detail:* the resolver reads the workspace from the authenticated principal. With no login it
  returns an id that matches nothing. Cross-tenant work like sign-up goes through one explicit
  `SystemTenant` helper.
- *Trap:* "Does the filter apply to `findById`?" — Yes in Hibernate 6.6: the tenant filter is
  built with `applyToLoadByKey=true`, which I checked in the bytecode. It does **not** apply to
  native SQL, which is why there are no native queries and why the DB constraints exist.

**Q: Why 404 and not 403 for another user's ticket?**
- *One-liner:* "So ids cannot be probed — a forbidden ticket and a missing ticket look the same."
- *Trap:* "Then why is status change 403?" — the caller can already see that ticket; the 403 is
  about the *action*, not the object's existence.

**Q: What's an IDOR and how did you find yours?**
- *One-liner:* "Authorization checked who you are but not whether the object is yours. I found it
  by logging in as a second customer and replaying every endpoint against the first customer's
  ticket — 10 out of 10 succeeded."
- *Detail:* the fix was one `TicketAccess.readable()` used by every endpoint, plus a test per endpoint.

**Q: Why `REQUIRES_NEW` in your system-scope helper?** — Hibernate binds the tenant when the
session opens and Spring opens it at transaction start; joining an existing transaction would
keep the old workspace.

**Q: Your rate limiter is in memory. Isn't that wrong with several instances?** — "It multiplies
the ceiling by the number of replicas, it doesn't remove it. 5 × 2 tries per 15 minutes is still
useless for guessing a password. Redis is the upgrade if we scale out."

### Numbers to remember

- **10/10** cross-user calls succeeded before the fix; **0/10** after.
- **7** tenant-owned tables, **4** composite same-workspace foreign keys.
- V3 on an existing PostgreSQL database: **0.19 s**.
- **5** failures per **15** min → 429.
- Test suite: **10** unit + **68** integration tests, **~1 min**.
