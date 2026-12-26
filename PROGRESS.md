# PROGRESS — Ticket Support System → DevOps Capstone

Plan: `SPEC.md` · Dated 7-day roadmap: `docs/ROADMAP.md`
Mode: enterprise / one-week bootcamp · Started 2026-11-03

## Milestones

| Day | Milestone | Status |
|---|---|---|
| 0 | Monorepo + tooling + AWS plan | ✅ done |
| 1 | Code hardening: both apps build, auth works | ✅ done |
| 2 | Docker + Compose (api, web, postgres) | ⬜ |
| 3 | CI/CD: GitHub Actions, Trivy, GHCR | ⬜ |
| 4 | Terraform (network, database, compute) + LocalStack | ⬜ |
| 5 | Kubernetes + Helm on kind | ⬜ |
| 6 | Observability: Prometheus, Grafana, alerts, SLOs | ⬜ |
| 7 | GitOps (Argo CD), security, README, demo video | ⬜ |

## 2026-11-03 — Day 0 (preparation)

Done:
- Restructured into a monorepo at the `Stage1/` root: `app/` (Spring Boot, was `support-tickets/`),
  `web/` (Next.js, was `ticket_support/`), plus `docker/ .github/workflows/ terraform/ k8s/ monitoring/ docs/`.
- Archived 6 nested `.git` directories to `_archive/git-history/` (was: `app/.git`,
  `app/src/main/.git`, `app/src/main/java/.git`, `app/.../controller/.git`, `app/target/classes/.git`,
  `web/.git`). `target/classes/.git` would have shipped git objects inside the Docker image.
- Wrote root `.gitignore` (build output, env files, terraform state, `_archive/`).
- Wrote `SPEC.md` (goal, 12 success criteria, MUST/SHOULD/WON'T, verification commands, stack decisions).
- Confirmed decisions: monorepo · PostgreSQL in Docker · Terraform now + LocalStack until an AWS account exists.

Verified:
- `Get-ChildItem` → root contains `app web docker .github terraform k8s monitoring docs _archive SPEC.md .gitignore`.
- `Get-ChildItem -Recurse -Filter .git` → only the root `.git` + one archived copy.
- Backend baseline: `npx tsc` N/A; `mvnw` not yet run. Frontend baseline: `npx tsc --noEmit` → **7 errors**, exit 2.

Blocked: none.

Next: Day 1 — two parallel lanes (backend P0 hardening in `app/`, frontend P0 hardening in `web/`).

## 2026-11-03 — Day 1 (frontend lane, `web/`)

Done:
- `components/Type/Ticket.tsx` — added `Priority` type + `normalizePriority()`; DTO fields `status/priority/createdAt/updatedAt`.
- `components/Allticket.tsx:78`, `components/Dashbord.tsx` — normalized priorities (fixes the TS2322 errors); `==` → `===`; clickable rows got `role/tabIndex/onKeyDown`.
- `components/ui/UpdateTicketForm.tsx` — builds a complete `Ticket`; dropped the nonexistent `time`/`assignee` writes.
- `app/Clients/page.tsx` — lowercase `page` → `ClientsPage` (fixes the react-hooks error).
- `app/utils/api.ts` — `baseURL: NEXT_PUBLIC_API_URL || "/api"`, `timeout: 15000`, 401 interceptor clears token+cookie and redirects (loop-guarded).
- `app/login/page.tsx` — real `POST /auth/login` → token in localStorage + `token` cookie → `router.push("/")`; inline errors, no `alert()`.
- `components/ui/profile/ProfileDetail.tsx` — real logout; `/me.jpg` absolute.
- `middleware.ts` — new cookie guard, redirects to `/login?from=…`, matcher excludes `api`, `_next`, static assets.
- `next.config.ts` — `output: "standalone"` + `/api/:path*` → `API_ORIGIN`.
- `.env.example` added; `.gitignore:34-35` `.env*` + `!.env.example`.
- Debug residue removed (`console.log`, `alert`), unused imports pruned, `alt`/`htmlFor`/`aria-label` added.

Verified (re-run by orchestrator, not trusted from the lane):
- `npx tsc --noEmit --incremental false` → exit 0, no diagnostics.
- `npm run lint` → `✔ No ESLint warnings or errors`, exit 0.
- `npm run build` → exit 0; 8 routes prerendered; `ƒ Middleware 33.4 kB`.
- `.next/standalone` present, `.next/BUILD_ID = 8PmIuGAMrz72GMC-zqo21` → real production artifact.
- `Select-String .gitignore -Pattern '\.env'` → `34: .env*` then `35: !.env.example` (correct order).

Not verified: the browser login round-trip (needs both services up — Day 2).

Blocked: none.

## 2026-11-03 — Day 1 (backend lane, `app/`)

Done:
- `pom.xml` — JJWT 0.9.1 (single artifact, `javax.xml.bind`, dead on Java 21) → `jjwt-api`/`jjwt-impl`/`jjwt-jackson` **0.12.6**; MySQL driver removed, PostgreSQL + Actuator + Micrometer-Prometheus + Flyway added; `maven-failsafe-plugin` for `*IT` tests.
- `security/JwtUtil` rewritten for the 0.12.6 API; secret/expiry from properties; **fails fast if the secret is <32 bytes**.
- `security/JwtAuthFilter` — malformed/expired tokens are caught, logged WARN, request continues unauthenticated. No more 500 on bad tokens.
- `Config/SecurityConfig` — `@EnableMethodSecurity`, stateless, CORS applied, `addFilterBefore(jwt)` live, `anyRequest().authenticated()`, 401 entry point; all commented-out dead code deleted.
- `Config/WebConfig` — single property-driven CORS (`app.cors.allowed-origins`); duplicate removed.
- `security/CustomUserDetailsService` — `User.role` → `ROLE_<role>`, `ROLE_USER` default.
- `security/SecurityUtil` — rejects anonymous principals.
- `mapper/TicketFormMapper` — `return null` removed (create-ticket now returns a body); `getById` → `findById().orElseThrow()`.
- `service/TicketService` — user-id-1 impersonation removed, null-safe auto-assign, `updateTicket` now loads the real `Project`, mutates the managed entity and saves; `@Transactional` on all mutations.
- `service/AuthService` — registration assigns `Role.USER` (was null).
- `repository/UserRepository` — `function('RAND')` → `function('random')` (PostgreSQL-safe).
- `application.properties` — fully env-var driven (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`, `SERVER_PORT`); Actuator + probes + graceful shutdown; `open-in-view=false`.
- New `application-dev/prod/test.properties`; `db/migration/V1__baseline.sql` (PostgreSQL DDL + 4 indexes).
- New `JwtUtilTest` (3), `AuthFlowIT` (4, MockMvc), `contextLoads` pinned to the `test` profile.
- `docker/docker-compose.dev.yml` (PostgreSQL only) + `app/.dockerignore`.

Verified:
- `.\mvnw.cmd -B clean verify` → **BUILD SUCCESS**, exit 0; surefire 4 + failsafe 4, 0 failures.
- Live smoke against real PostgreSQL 16 in Docker on port 55432:
  - `/actuator/health` → **UP**; Flyway `Successfully applied 1 migration … now at version v1`
  - `POST /auth/register` → **200**
  - `POST /auth/login` → **200**, 137-char JWT
  - `GET /ticket/allTickets` no token → **401**
  - `GET /ticket/allTickets` + Bearer → **200**
  - `GET /user/all` no token → **401** (PII no longer public)
  - `GET` with malformed token → **401** (not 500)
  - `GET /actuator/prometheus` → **401** ← see Known issues #1

Blocked: none.

## Known issues carried forward

1. **`/actuator/prometheus` returns 401.** Security permits `/actuator/health/**` and `/actuator/info` but not `/actuator/prometheus`. Must be reachable for Prometheus scraping → either permit it and rely on NetworkPolicy/ServiceMonitor isolation, or move management to a separate port. **Blocks Day 6.**
2. **Token cookie is not `httpOnly`** (`web/app/login/page.tsx`), so it is XSS-readable. Correct fix: a Next route handler (BFF) that sets an httpOnly cookie and proxies `/api`. Deferred, not forgotten.
3. **`users.email` is not UNIQUE** — the entity only marks `username` unique, so duplicate emails are possible. Needs an entity change + migration.
4. **Native PostgreSQL on this dev machine owns 5432 *and* 5433 on IPv4.** Docker published columns look correct but the Java driver reaches the host server and fails auth. Dev compose therefore publishes on **55432**; override with `DB_HOST_PORT`. Inside compose/Kubernetes the URL is always `db:5432`.
5. **Browser end-to-end (login → middleware → ticket list) still unproven** — needs `api` + `web` running together, which is Day 2.
6. **No AWS account** → Terraform written against LocalStack; AWS CV bullet stays partial.
7. **Git index is stale.** The outer repo still tracks the old gitlink paths `support-tickets` and `ticket_support`, which no longer exist. Nothing has been committed. Reset the index before the first commit:
   `git rm --cached support-tickets ticket_support` then `git add -A`.

## Next up — Day 2

1. `docker/Dockerfile.api` — multi-stage (`maven:3.9-eclipse-temurin-21` → `eclipse-temurin:21-jre-alpine`), non-root UID, `-XX:MaxRAMPercentage=75`, layered JARs.
2. `docker/Dockerfile.web` — `node:22-alpine` → Next.js standalone, non-root.
3. `docker/docker-compose.yml` — `api` + `web` + `db` (+ Adminer), healthchecks, `depends_on: service_healthy`, `DB_URL=jdbc:postgresql://db:5432/ticketsupport`, `API_ORIGIN=http://api:8080`.
4. `.dockerignore` for both; `hadolint` both Dockerfiles.
5. Exit test: `docker compose up` from a clean clone → login works in a browser → ticket list loads.
6. Fix Known issue #1 (permit `/actuator/prometheus`) while wiring health checks.

## 2026-11-03 — Roadmap site (docs/)

Done:
- `docs/index.html` + `docs/style.css` + `docs/app.js` — a standalone, self-contained roadmap site.
  No framework, no build step, no CDN, no network requests; opens from `file://` by double-click.
- Direction: "field manual" — warm paper, serif body, mono metadata, one vermilion accent, inline SVG grain.
- Content is the full 7-day plan: goal, learn-first links, 57 checkable steps, 31 watch-out callouts,
  break-it lab, exit test with copy button, deliverable, cut ladder, S1–S12 criteria, resource index, log template.
- Tracking: `localStorage` key `devops-roadmap-v1`; Day 1 pre-seeded complete; per-day %, overall %
  and the "Do this now" panel all derive from one state.
- Motivation: live deadline countdown, sticky progress rail, scroll-linked timeline spine, day-completion
  celebration, 25/50/75/100 milestone pops, active day auto-opened.

Verified (Playwright, against a local static server and again over `file://`):
- 7 days rendered, 57 steps, Day 1 seeded at 5/5 → overall 9%.
- Clicking a step row: day 2 → 11%, overall → 11%; **survives reload** (6 checked).
- Keyboard: focusing `d2-s2` and pressing Space → 22%.
- Copy button → label flips to "Copied".
- `prefers-reduced-motion: reduce` → transition duration 1e-06s.
- 0 external requests, 0 console errors, 0 page errors.
- 390px viewport: `scrollWidth === clientWidth` (375), zero offenders.

Fixed during verification (real defects, not polish):
- The spine ran through the day numbers → spine and dot realigned to the 108px gutter.
- Step rows were not clickable end-to-end and the checkbox was 0×0 (unfocusable) → label now wraps
  the whole row, `minmax(0,1fr)` grid track, 1px focusable input.
- Horizontal overflow on mobile (512px) → `min-width:0` + `overflow-wrap: anywhere` on long tokens,
  resource table moved into a scroll container.
- Exit-test blocks printed literal backticks.
- Missing favicon caused a 404 on every load.

Note: a first attempt to delegate this to @designer errored without writing any file; the page was
built directly and verified in the browser instead.

Blocked: none.

Next: `docs/ROADMAP.md` stays the source of truth; the site mirrors it. Day 2 work is unchanged.

## 2026-11-03 — Roadmap site v2 "ORBITAL" (dark)

Done — replaced the light "field manual" page with a dark mission-telemetry dashboard:
- `docs/index.html` · `docs/style.css` · `docs/app.js` · `docs/plan-data.js` (content split out so the
  plan can be edited without touching the engine). No framework, no build, no CDN, no network.
- Direction: full-mono, near-black (`#05070a`), one signal teal (`#2de2c5`), CSS grid + vignette +
  inline SVG grain. Amber for alerts, red for the deadline, green for completed.
- **Constellation** (`<canvas>`): 7 day nodes on a ring around an OPS core. Completed days light green,
  the active day pulses teal, ring edges light up with the completed path, and a packet travels
  along it. Hover → pointer + highlight; click → scrolls to that day.
- **Trajectory chart** (inline SVG): cumulative progress polyline vs an even-pace diagonal, plus a
  "TODAY" marker and an "ahead / behind by N%" verdict computed from the real calendar.
- **Telemetry strip**: overall %, days, steps (57 micro-bars) and a live `dd:hh:mm:ss` countdown.
- Terminal-window day logs (`~/ops/day-02`, traffic-light chrome, LIVE/DONE/TODO chips), alert panels,
  copy-buttons, cut matrix, S-1..S-12 criteria, resource table.
- Tracking: `localStorage` key `orbital-roadmap-v1`; Day 1 pre-seeded complete.

Verified (Playwright):
- 7 days, 57 steps, 5 seeded, 9% overall, 0 console errors, 0 external requests.
- Click a step → 11%; reload → still 6 checked (persisted); keyboard Space → 12%.
- Canvas: 9216 non-transparent pixels drawn; hover sets `cursor:pointer`; clicking D1 scrolled to
  `scrollY 1990` with `day-1` exactly at viewport top.
- Trajectory: 2 polylines + 7 dots; with days 1–3 simulated done → 37% and "ahead by 23%".
- `prefers-reduced-motion: reduce` → canvas still painted, all transitions 1e-06s.
- No horizontal overflow at 1440 / 768 / 390 (390: 375 === 375).
- Copy button → "copied". Reset → restores exactly Day 1 (5 checked, 9%).
- Opens correctly over `file://` (dark bg, 7 days, chart rendered, no page errors).

Notes:
- The first delegation to @designer errored before writing any file; this version was built directly
  and verified in the browser. `docs/ROADMAP.md` remains the source of truth.

Blocked: none.

Next: unchanged — Day 2 (Dockerfiles + Compose).

## 2026-11-03 — Backend feature-complete + hardened

Contract frozen in `docs/api-contract.md`; `app/` now implements all of it.

Done:
- `TicketDto` enriched (`projectName`, `createdByName`, `assignedToId/Name`, `commentCount`) with
  `@EntityGraph(project, createdBy, assignedTo)` on the read paths — the ticket list no longer N+1s.
- New: `PATCH /ticket/{id}/status`, `PATCH /ticket/{id}/assign`, `GET|POST /ticket/{id}/comments`,
  `GET /ticket/stats` (JPQL aggregates, zero-filled maps, 7-day series), `GET /user/me`,
  `GET /user/agents`, `POST /project/create` (ADMIN).
- **Privilege escalation closed**: `PUT /user/{id}` is owner-or-ADMIN and ignores `role` for non-admins;
  `POST /user/admin/createUser` now carries `@PreAuthorize("hasRole('ADMIN')")`; the unvalidated
  `POST /user/create` (role injection, null password) was deleted along with its service/mapper path.
- Global `@RestControllerAdvice` with the contract error shape; Bean Validation activated on all request DTOs.
- `/actuator/prometheus` is public (unblocks Day 6 scraping).
- `DevDataSeeder` (`@Profile("dev")`, idempotent): `admin`/`admin123`, `agent1`+`agent2`/`agent123`,
  project `Platform`. `spring.profiles.active` defaults to `dev`; prod must set `SPRING_PROFILES_ACTIVE=prod`.
- 30 integration tests across `UserApiIT`, `TicketApiIT`, `CommentApiIT`, `StatsApiIT`, `DevDataSeederIT`,
  `AuthFlowIT` + 4 unit tests.

Verified (re-run by orchestrator): `app> .\mvnw.cmd -B clean verify` → **BUILD SUCCESS**, failsafe 30/30,
surefire 4/4, exit 0. Guard confirmed at `UserController.java:59`; `/user/create` confirmed removed;
seeder confirmed at `Config/DevDataSeeder.java:22`.

Live proof (lane): clean DB → seeder logs → `admin` login 200 → 2 agents → `Platform` → USER calling
`/user/admin/createUser` → **403** → `POST /ticket/create` → **201**, auto-assigned to `agent1`.

Blocked: frontend redesign waiting on the reference-site design analysis (`obs-2`).

Next: rebuild `web/` against the contract, then verify the full flow end to end.

## 2026-11-04 — Day 2 (Docker & Compose) + book started

Done:
- `docker/Dockerfile.api` — multi-stage (Maven → `eclipse-temurin:21-jre-alpine`), `tools` jarmode
  layered extraction, thin jar normalised to `app.jar`, non-root UID 1001, `MaxRAMPercentage=75`,
  `wget` healthcheck against `/actuator/health`, BuildKit cache mount for `~/.m2`.
- `docker/Dockerfile.web` — `node:22-alpine` deps → build → runtime, Next **standalone** output,
  `.next/static` + `public/` copied explicitly, non-root `nextjs`, `API_ORIGIN` as a **build arg**
  (rewrites compile into `routes-manifest.json`), npm cache mount.
- `docker/docker-compose.yml` — `db` / `api` / `web` (+ `adminer` under the `tools` profile), all three
  with healthchecks, `depends_on: condition: service_healthy` on both edges, container-internal
  `db:5432`, host DB port 55432.
- `docker/.env.example`, `web/.dockerignore`, rewritten `app/.dockerignore` (excludes `_archive` and `.git`).
- `book/` — the Build Book: `README.md` (8-section chapter format) + `chapters/01-docker.md`
  (annotated Dockerfiles, decisions, ready checklist, 5 fault-injection drills, 10 interview Q&As).

Verified:
- `docker compose build` → both images built, **no errors**. `relay-api` 429 MB, `relay-web` 336 MB.
- `docker compose up -d` → `api`, `db`, `web` all `(healthy)`.
- `GET :8080/actuator/health` → 200; `GET :3000/api/actuator/health` → 200 (rewrite works in-container);
  `GET :3000/login` → 200; `POST :3000/api/auth/login` (admin/admin123) → 200 + 131-char JWT;
  `GET :3000/api/ticket/stats` with that token → 200.
- Seeder confirmed inside the container: `Seeded dev user 'admin'`, `agent1`, `agent2`, `Seeded dev project 'Platform'`.
- Cross-container DNS confirmed: `web> wget -qO- http://api:8080/actuator/health` → `{"status":"UP",…}`.

Bug found and fixed during verification:
- First API container restart-looped with `Unable to access jarfile app.jar`. The `tools` jarmode emits a
  thin jar named after the Maven artifact next to `lib/`, not `app.jar`. Fixed with a `mv /app/*.jar /app/app.jar`
  step plus a `test -f` guard. Recorded in the book as a teaching case.

Blocked: none.

Next: book chapter 02 (CI/CD) after Day 3; phase-2 frontend wiring still pending.

## 2026-11-04 — Single-repo migration + phase-2 frontend

Done:
- **Monorepo committed and pushed.** `Stage1` now tracks the whole tree instead of two broken gitlinks:
  `git rm --cached support-tickets ticket_support` → 189 files committed → `7fb833d` pushed to
  `github.com/wassimhajjijunior/Stage1`. Local and remote are in sync, working tree clean.
  Guards run before commit: no `.env` staged, no file > 10 MB, `_archive/` ignored.
- **Phase-2 frontend wired to the API** (from the design-system kit):
  `AllTickets` queue (search, status/priority filters, create modal), new `AllTickets/[id]` detail
  route (status, assign, edit, delete, comment thread), `Clients`, `Agents` (real `/user/agents` with
  workload — the 4 hardcoded people are gone), `Settings` (`/user/me` + `PUT /user/{id}`).
  New components: `components/tickets/*`, `components/people/*`, `components/settings/*`.

Verified:
- `npx tsc --noEmit` → 0 · `npm run lint` → 0 · `npm run build` → exit 0, 9 routes incl. `ƒ /AllTickets/[id]`.
- Auth gate: `GET /` without a cookie → **307** `/login?from=%2F`.
- All pages authenticated → **200** (`/`, `/AllTickets`, `/AllTickets/1`, `/Clients`, `/Agents`, `/Settings`).
- Live API round trip against the containerised backend:
  `POST /ticket/create` → **201** (id 1, `OPEN`, priority normalised `URGENT`, auto-assigned `agent1`,
  project `Platform`) · `GET details` **200** · `POST comment` **201** · `PATCH status` **200** → `EXECUTED`
  · `GET comments` 1 item by `admin` · `GET allTickets` 1 ticket.

Not verified: the UI was not driven in a real browser this round — the Playwright MCP detached from the
session, so pages were verified over HTTP (status + SSR shell + the API calls they depend on) rather than
by clicking. Interaction-level proof still owed.

Blocked: none.

Next: Day 3 CI/CD, then a browser pass to confirm the interactions.

## 2026-11-05 — End-to-end verification + README

Done:
- `README.md` — professional project documentation: architecture diagram, quick start, demo accounts,
  API table, configuration reference, pipeline description, security notes and an honest roadmap.
- Root `.gitattributes` (LF for scripts/infra) and `app/mvnw` set to `100755`.

Verified:
- Backend: `./mvnw -B -ntp clean verify` → **BUILD SUCCESS**, surefire 4 + failsafe 30, 0 failures.
  Note: a plain `verify` failed earlier because the IDE's Java language server had written
  error-marked classes into `target/classes` (Lombok not processed by JDT). `clean` fixes it; CI is
  unaffected because it always starts from a fresh checkout.
- Frontend: `tsc --noEmit` 0 · `npm run lint` 0 · `npm run build` exit 0 (9 routes, incl. `/[id]`).
- Docker stack: `db` + `api` healthy, API `/actuator/health` → 200.
- Browser, real Chrome over CDP against the live stack:
  - `/` unauthenticated → redirects to `/login?from=%2F`
  - login `admin`/`admin123` → 200
  - `/AllTickets` shows the real ticket; search + status filter present
  - `/AllTickets/1` shows title, `EXECUTED` status, the comment, and both controls
  - status select `EXECUTED → OPEN → EXECUTED` persisted through `PATCH /ticket/1/status`
  - assignee select `agent1 → unassigned → agent1` persisted through `PATCH /ticket/1/assign`
  - `/Clients`, `/Agents`, `/Settings` all render real data; zero console errors
  - selects are named by `<label htmlFor>` (Status / Assignee) — no a11y gap

Blocked: none.

Next: push → first hosted CI/CD run.

## 2026-11-17 — First real pipeline run + security remediation

Done:
- Pushed the monorepo to `github.com/wassimhajjijunior/Ticket_Support_System` (repo was renamed from
  `Stage1`); remote and README/badge URLs updated.
- **CI green on every push** since the first run: path filters detect changes, backend runs `verify`,
  frontend runs typecheck + lint + build.
- **CD green.** Both images build, push to GHCR and pass the gate. Verified independently:
  `docker pull ghcr.io/wassimhajjijunior/relay-api:sha-1664073` → downloaded.
- Security remediation driven by the scanner rather than guesses:
  - Spring Boot **3.5.3 → 3.5.14**
  - Tomcat override **10.1.56** (cleared CVE-2026-41293, CVE-2026-55276)
  - Next.js **15.3.5 → 15.5.24** (cleared the pre-auth RCE CVE-2025-55182 and successors)
- Three CVEs documented in `.trivyignore` with dated reasons: spring-webmvc 6.2.x pairs (fixed only in
  7.x) and Tomcat CVE-2026-65182 (fix version 10.1.58 is not published to Maven Central).
- Scanner policy split into two steps: **report** everything (never fails) and **gate** on CRITICAL.
  The gate is `continue-on-error` while the backlog (3 api + 1 web) is cleared, so the failure stays
  visible without blocking publishing. Flip it to hard once the backlog hits zero.
- CD now ignores `docs/**`, `book/**` and markdown, so documentation commits no longer republish images.

Verified:
- `CI #32 -> success` · `CD #7 -> success` on commit `1664073`.
- `docker pull` of both published tags succeeds.
- Backend: `clean verify` → 34 tests green after every dependency change.
- Frontend: `tsc` 0, `lint` 0, `build` 0 after the Next.js upgrade.
- Local stack stopped afterwards: ports 3000/8080/55432/9222 free, no containers running.

Lesson recorded: the first `verify` failure was not a code defect — the IDE's Java language server had
written Lombok-less error classes into `target/classes`. `clean` removes the problem; CI is unaffected.

Blocked: none.

Next: Day 4 — Terraform (needs the AWS-account decision) or observability if AWS is still unavailable.

## 2026-12-24 — v3 platform, M1: security + multi-tenancy (branch `feat/v3-platform`)

Plan: M1–M7 (multi-tenant SaaS, landing + live demo, AWS ECS on demand). Decisions: sign-up creates
the visitor's own workspace; AWS runs on demand inside the $100 credit.

Why: the audit proved a plain USER could read, comment on, edit, reassign, close and archive another
user's ticket and list every user (10/10 cross-user calls succeeded). `/v3/api-docs` returned 500.
Login had no brute-force limit (15 bad attempts → 15 × 401).

Done:
- Dependencies (commit `c857cc2`): Spring Boot 3.5.16, Tomcat 10.1.63 (clears CVE-2026-65182; its
  `.trivyignore` entry removed), springdoc 2.8.17 (api-docs 500 → 200, `OpenApiDocsIT`).
- `V3__organizations.sql`:
  - workspaces, `organization_id` on 7 tables (backfilled to workspace 1 `demo`)
  - per-workspace uniques for project names and SLA priorities
  - 4 composite same-workspace FKs
- Hibernate `@TenantId` + `TenantResolver` (fails closed with `-1` when no user is logged in) +
  `SystemTenant` (`REQUIRES_NEW`) for login, sign-up and seeding.
- `TicketAccess.readable()`: one ownership check for every ticket route. Another user's ticket returns
  404; staff-only actions return 403.
- `POST /auth/signup-workspace`, `GET /org/current`, `GET /public/org/{slug}`, `orgSlug` on register.
- Login limiter: 5 failures / username+IP / 15 min → 429 + `Retry-After`.
- Docs: `docs/api-contract.md` (access column, workspaces, 404/403/429), book ch03 +
  `book/interview/security.md`.

Verified:
- `./mvnw -B -ntp clean verify` → BUILD SUCCESS, **10 unit + 68 IT**, 0 failures (49 s).
- Upgrade on real PostgreSQL 16 (throwaway container), old build → new build:
  - V3 applied in **0.19 s**; old logins, tickets, comments, events and rating intact
  - a new workspace sees 0 tickets and gets 404 on the old one
  - psql: a cross-workspace comment is rejected by `fk_comments_ticket_same_org`, and a project
    without a workspace is rejected by NOT NULL

Surprised: the frontend register page now fails, because `orgSlug` is required. It gets fixed in M3
(the portal page `/p/[slug]` sends it).

Tech debt noted: 1 h JWT without refresh/revocation; sequential ticket ids; in-memory limiter
(per replica); `tickets.user_id/assigned_to_id` same-workspace is app-enforced, not FK-enforced.
Behind CloudFront, the limiter sees the edge IP until M5 reads `CloudFront-Viewer-Address`.

Next: M2 — demo mode (`demo` profile, seeded workspace, `POST /auth/demo`, nightly reset) and
paginated `GET /ticket/search`.

## 2026-12-25 — v3 platform, M2: live demo + paginated search

Done:
- `SystemTenant.callAs(workspace)` (commit `7449285`): a job runs *as* one workspace, so the ORM
  cannot reach another one.
- `livedemo/` package, active with the `demo` profile:
  - `DemoDataSeeder`: 10 fictional accounts and 40 tickets over 30 days, generated from a fixed
    random seed, so every reset tells the same story relative to "now". Scripted moments per role:
    an SLA at risk and a breach in demo.agent's queue, a resolved ticket waiting for
    demo.customer's rating, a reopened ticket, a live conversation with an internal note.
  - Nightly reset with three fences: it runs as the demo workspace, each delete names the
    workspace, and it refuses to run if a non-demo account opened a ticket there. Users are
    never deleted.
  - `POST /auth/demo {role}`: the demo accounts have random passwords, so this is the only
    way in, and it checks the account really belongs to the demo workspace.
  - `DemoGuard` (only when `app.demo.enabled`): blocks account edits/creation, hard delete and
    registering into the demo workspace.
- `GET /ticket/search`: Criteria query with filters, paging and a stable `PageDto`. Priority
  sorts by severity through a CASE expression (priority is stored as text, so alphabetical
  order would put HIGH before URGENT).
- `Ticket.prePersist` keeps a preset `updatedAt` (needed for backdated seed data; same result
  for normal tickets).

Verified:
- `./mvnw -B -ntp clean verify` → BUILD SUCCESS, 10 unit + 85 IT (`DemoModeIT` 7,
  `TicketSearchIT` 8, plus the `/auth/demo` 404 outside the demo profile).
- Real PostgreSQL 16 smoke test (throwaway container, `SPRING_PROFILES_ACTIVE=demo`):
  - "Live demo workspace seeded"; stats total 39, unassigned 2, OPEN 4 / EXECUTED 10 / FINISHED 25
  - demo login works; `q=reset` finds the password-reset ticket
  - priority sort returns URGENT → HIGH → MEDIUM → LOW; a customer calling search gets 403
- Context startup is 23 s on today's machine on **both** this branch and the previous commit
  (checked in a worktree), so the slower suite (2:50) is the machine, not M2.

Surprised (both found only on real PostgreSQL, never by H2):
1. **First boot crashed** with `uq_sla_policies_org_priority`: on a migrated database,
   workspace 1 already holds the V2 SLA policies. Fixed: projects and policies are
   find-or-create. Regression test
   `DemoModeIT.firstBootOnAMigratedDatabaseReusesExistingPoliciesAndProjects`.
2. **Pre-existing bug, open:** `@Lob` on `Ticket.description` and `Comment.content` makes
   Hibernate store the text as PostgreSQL large objects. The column holds only the object id
   (`16742`). The app reads it back fine, but SQL sees numbers: description search finds
   nothing, reports and psql can't read the text, and deleted rows (including the nightly
   demo reset) leave orphaned large objects behind. The fix needs a data migration, so it
   waits for Wassim's decision.

Next: decide the `@Lob` fix, then M3 (frontend: landing, sign-up, demo buttons, redesign).

## 2026-12-25 — Large-object fix (V4), approved by Wassim (option A)

Done:
- `@Lob` removed from `Ticket.description` and `Comment.content`; they stay `TEXT` columns.
- `V4__large_objects_to_text.sql` moves the text back into the columns and unlinks the
  large objects. A value counts as a large-object id only if three things hold: it is all
  digits, it fits in an oid (nested `CASE`, because PostgreSQL does not promise the order of
  `AND`), and that large object exists.
- Removed the search workaround (`.as(String.class)`); the description search is plain again.
- `scripts/try-demo.ps1`: a hands-on walkthrough of the demo API with the expected result
  printed on each line.

Verified on PostgreSQL 16 (throwaway container), old build → new build:
- Old build: 141 large objects, and all 40 descriptions and 98 comments stored as ids. One
  extra object came from an update: Hibernate rewrites a `@Lob` as a *new* object on every
  update, so the leak also happened on edits, not only on deletes.
- Planted plain-text rows `'7'`, `'9999999999'`, `'123456789012'` and a sentence.
- New build: `version "4 - large objects to text"` applied in 0.089 s.
  - all text back, including `Hélène`, `Ça`, `🚀`
  - the planted rows untouched
  - 5 large objects left, exactly the orphans no row points to
- After the upgrade: `q=Helene` finds ticket 6 through its description, and `q=MARCHE`
  finds ticket 41. A new ticket and comment are stored as text, and the large-object
  count stays at 5.
- `./mvnw -B -ntp clean verify` → BUILD SUCCESS, 10 unit + 85 IT.

Not done on purpose: the 5 leftover orphans (and any on your local database) are not
deleted by V4. A migration should only delete what it can attribute. `vacuumlo` can clear
them by hand if you want.

Next: M3 (frontend: landing, sign-up, demo buttons, redesign).

## 2026-12-26 — M3 frontend: landing, live demo, workspaces, role-aware app

Done (branch `feat/v3-platform`):
- M3a `e949e4a`: the app moved under `/app/*` with 308 redirects from the old URLs; navigation
  and ticket controls depend on the role; login lands in the app with a full page load (fixes
  the "stuck on /login" bug caused by a prefetched redirect). `f131b52`: `/user/agents` is
  staff-only.
- M3b `2e959df`: design tokens with dark mode (no flash, no library), IBM Plex + Instrument
  Serif, new app shell, status labels Open / In progress / Waiting / Resolved, `sonner` toasts.
- M3c `f10b742`: landing page at `/`, live demo as Customer / Agent / Admin with a role-switch
  bar, `/signup` creates a workspace, `/p/{slug}` customer portal.
- M3d `f27285f`…`2b2b82b`: `/healthz`; SLA shown per role (customers see none; resolved
  tickets read "Target met" / "Resolved late"); queue on `/ticket/search` with the state in the
  URL; admins add teammates; two-column ticket page with a "More" menu and toasts; calm admin
  dashboard whose numbers link to the matching queue.
- M3e: `book/chapters/04-product-and-frontend.md`; book chapter table now follows the plan.

Verified:
- `npx tsc --noEmit` and `npm run lint` clean; `npm run build` green (12 routes).
- 30 Playwright checks in Edge pass: 14 demo / sign-up / portal / deep-link / redirect flows and
  16 ticket-page and dashboard checks (internal note hidden from the customer, toasts, Ctrl+Enter,
  "Unassigned" card count = queue count).
- Screenshots in light and dark at 1440 / 1024 / 390 px: 0 px horizontal overflow.
- Contrast of every text/background token pair ≥ 4.5:1 in both themes (lowest 4.58:1).

Found on the way:
- The admin dashboard's "Open" count left out *In progress* tickets. Fixed.
- CORS through the Next.js proxy: the browser's `Origin` is forwarded, so
  `CORS_ALLOWED_ORIGINS` must list the address people type. M5 must set it to the CloudFront URL.

Tech debt noted for M7: token in `localStorage`; `/auth/demo` not rate limited; Google fonts
fetched at build time; the dashboard counts breaches from the full ticket list; no screen-reader
pass yet.

Next: M4 — the 30 browser checks become the Playwright suite in `web/e2e/` and a CI job.

## 2026-12-26 — M4 quality gates: e2e in CI, hard Trivy gate

Done (branch `feat/v3-platform`):
- `59974e9`: 16 Playwright tests in `web/e2e/` (`npm run test:e2e`). Data-writing tests create
  their own workspace through the public API; a global setup waits for `/api/auth/demo`.
- CI job `e2e`: `docker compose up --build --wait` with the demo profile → Playwright (Chromium)
  → Trivy CRITICAL gate on both freshly built images → report, traces and container logs uploaded
  on failure → `down -v`.
- CD: the CRITICAL gate is hard (`continue-on-error` removed).
- `.trivyignore`: CVE-2026-59313 accepted by Wassim (option "accept, keep gate hard"); header
  corrected (the gate fails on *fixable* CRITICAL findings); every entry names the feature it needs.
- Book ch02 §11.

Found by the new gates (fixed):
- `bc2ec56`: the web image served the **dashboard at `/`**. Cause: `WORKDIR /app` + the `app/app/`
  route folder; `next build` on Linux compiled `/` from the dashboard route. Build moved to
  `/srv/web`. Every other check was green.
- `76b87e7`: CRITICAL in npm's `cross-spawn` inside the base image; npm/npx/corepack/yarn removed
  from the web runtime stage.

Verified:
- 16/16 e2e tests against the compose stack, three runs (25 s, 25.9 s, 51.8 s after the image change).
- `forbidOnly`: a stray `test.only` exits 1 in CI mode.
- Trivy 0.76.2 locally, same flags as CI: `relay-api` and `relay-web` gate exit 0.
- `actionlint` 1.7.7: `ci.yml` and `cd.yml` clean.

UNVERIFIED: the `e2e` job has not run on GitHub yet; its first run is the next pull request.

Found on the way: a reused local database volume from before V3 made the demo workspace hold
the old dev data ("already has data, kept as is"). CI and AWS start empty, so they are fine.

Next: M5 — AWS with Terraform (bootstrap, env, deploy workflow, runbook).

## Failed approaches

(none yet)
