# 02 — CI/CD with GitHub Actions

> **Status:** ✅ running and green.
> CI #32 and CD #7 succeeded on `main`. Both images are published to GHCR and were pulled back to verify.
> Since M4 (2026-12-26) the CRITICAL gate is **hard** in CD and also runs on every pull request
> (§11). Three spring-webmvc CVEs with no 6.2.x fix are accepted in `.trivyignore`, each with a reason.

---

## 1. What we built

Two GitHub Actions workflows and a Dependabot configuration:

- **CI** runs tests, type checking, linting and builds on every pull request and on `main`.
- **CD** builds both Docker images on merges to `main`, pushes them to GHCR, and scans them with Trivy.
- **Dependabot** proposes weekly updates for Maven, npm, Docker base images and GitHub Actions.

The workflows live in `.github/workflows/ci.yml`, `.github/workflows/cd.yml` and `.github/dependabot.yml`.

---

## 2. Why it exists

Before CI, “it works” meant “it worked when somebody last ran it on their laptop”. A pull request could
break the backend tests or the frontend build without anyone noticing until deployment.

CI makes correctness **repeatable and visible**. CD turns the same source commit into a traceable,
scanned artifact. The important boundary is:

> CI answers “should this change be accepted?” CD answers “what exactly should run?”

A registry tag is not proof that the code is good. It is only proof that an image was produced.

---

## 3. The decision

| Decision | Options | Chosen | Trade-off |
|---|---|---|---|
| Repository shape | separate workflows per repo vs **one monorepo pipeline** | monorepo + path filters | one source of truth, but filters are mandatory to avoid unnecessary builds |
| Test trigger | every push vs **PR + main** | PR + main | catches problems before merge and confirms the merged result |
| Backend test phase | `test` vs **`verify`** | `verify` | runs Failsafe integration tests as well as Surefire unit tests |
| Registry | Docker Hub vs **GHCR** | GHCR | `GITHUB_TOKEN` already has permission; no extra registry credential |
| Vulnerability gate | report only vs **fail on HIGH/CRITICAL** | fail | stronger guarantee, but base-image CVEs can block merges |
| Action versions | latest majors vs **stable majors** | stable (`v4`, `v5`, `v6`) | avoids surprise breaking changes; Dependabot can propose upgrades later |
| Scan/push order | scan then push vs **push then scan** | push then scan | simpler and cache-friendly, but a vulnerable image may exist briefly |

**Accepted limitation:** CD pushes before scanning. The job still fails when Trivy finds a qualifying
CVE, so deployment can be blocked, but the tag already exists. For a strict “never publish vulnerable
images” guarantee, build with `load: true`, scan locally, and only push after the scan passes.

---

## 4. How it works

### 4.1 Path-filtered CI

```yaml
changes:
  outputs:
    backend: ${{ steps.filter.outputs.backend }}
    frontend: ${{ steps.filter.outputs.frontend }}
  steps:
    - uses: actions/checkout@v4
    - uses: dorny/paths-filter@v3
      id: filter
      with:
        filters: |
          backend:
            - 'app/**'
            - 'docker/Dockerfile.api'
          frontend:
            - 'web/**'
            - 'docker/Dockerfile.web'
```

`dorny/paths-filter` sets an output to the string `true` when any matching file changed. The two build
jobs then gate on that output:

```yaml
if: needs.changes.outputs.backend == 'true'
```

**Why this matters:** a frontend-only PR does not download Maven dependencies or compile Java. A
backend-only PR does not run `npm ci` or `next build`. Monorepos need this deliberately; it is not automatic.

### 4.2 Backend job

```yaml
- uses: actions/setup-java@v4
  with:
    distribution: temurin
    java-version: '21'
    cache: maven

- run: chmod +x mvnw
- run: ./mvnw -B -ntp verify
```

`cache: maven` reuses dependencies between runs. `-B` is batch mode and `-ntp` suppresses transfer
progress logs, which makes CI output readable. The H2 `test` profile means no PostgreSQL service is
needed in CI.

On failure, Surefire and Failsafe reports are uploaded as artifacts so the failure can be diagnosed
without rerunning the job.

### 4.3 Frontend job

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: '22'
    cache: npm
    cache-dependency-path: web/package-lock.json
- run: npm ci
- run: npx tsc --noEmit --incremental false
- run: npm run lint
- run: npm run build
```

These are four separate gates on purpose: dependency installation, type correctness, style rules and
actual production compilation. A TypeScript error is not the same failure as a Next.js build error;
separate steps make the cause visible immediately.

### 4.4 CD matrix

```yaml
matrix:
  include:
    - name: api
      context: ./app
      dockerfile: ./docker/Dockerfile.api
    - name: web
      context: ./web
      dockerfile: ./docker/Dockerfile.web
```

One job definition publishes both images. `fail-fast: false` means an API failure does not hide a web
failure. BuildKit caches are scoped by image so one service cannot poison the other’s cache.

### 4.5 Tags and registry identity

```yaml
owner="$(echo '${{ github.repository_owner }}' | tr '[:upper:]' '[:lower:]')"
```

GHCR package paths must be lowercase. GitHub usernames are not guaranteed to be lowercase, so the owner
is normalized rather than assumed.

`docker/metadata-action` produces a commit SHA tag and `latest` on the default branch. The SHA tag is
the deployment candidate; `latest` is a convenience pointer, not a rollback strategy.

### 4.6 Web build argument

```yaml
build-args: ${{ matrix.name == 'web' && 'API_ORIGIN=http://api:8080' || '' }}
```

Only the web image consumes `API_ORIGIN`. Supplying it to the API image would produce an unused-build-arg
warning. The value is needed at build time because Next.js compiles rewrites into the route manifest.

### 4.7 Vulnerability gate

```yaml
- uses: aquasecurity/trivy-action@v0.36.0
  with:
    image-ref: ${{ steps.image.outputs.sha_tag }}
    exit-code: '1'
    ignore-unfixed: true
    severity: CRITICAL,HIGH
```

`ignore-unfixed` avoids failing on CVEs for which no patched package exists yet. That is a pragmatic
choice for a bootcamp, not a claim that unfixed vulnerabilities are harmless. High/critical findings with
available fixes still fail the job.

---

## 5. Do it yourself

### Offline validation already performed

```powershell
# Parse all three YAML files with js-yaml (already present through eslint).
# Query each action's GitHub tags and compare every `with:` key to action.yml.
```

Results:

- All three YAML files parse successfully.
- All 13 action references resolve to real tags.
- Every supplied `with:` input exists in the corresponding action schema.
- `mvnw` is committed as `100755`.
- Root `.gitattributes` pins LF for workflows, Dockerfiles and infrastructure files.

### Start the first real run

```powershell
git push origin main
```

Then inspect **GitHub → Actions** and record:

1. Whether `changes` correctly identifies the modified paths.
2. Whether backend `verify` runs all unit and integration tests.
3. Whether frontend typecheck, lint and build all pass.
4. Whether both GHCR packages receive a `sha-*` tag.
5. Whether Trivy blocks or passes each image.

**This has not been executed yet.** Any timing or runtime result added later must come from that run.

---

## 6. Really ready

| Check | Status | Evidence |
|---|---|---|
| YAML parses | ✅ | js-yaml validation of all three files |
| Action tags exist | ✅ | GitHub API checks |
| Action inputs valid | ✅ | each action's `action.yml` |
| Maven wrapper executable | ✅ | Git mode `100755` |
| CI runs on PRs and pushes | ✅ | workflow ran on every push |
| Path filters work | ✅ | `3619253` → backend **and** frontend ran; `2fc945c` (web-only) → `Filter backend = false`, backend skipped |
| Backend tests pass in CI | ✅ | CI #20: backend job success, 50 s |
| Frontend build passes in CI | ✅ | CI #20: frontend job success, 56 s |
| Images publish to GHCR | ✅ | CD #7 success; `docker pull …relay-api:sha-1664073` downloaded |
| Trivy runs and reports | ✅ | report step listed 20 (api) / 21 (web) findings |
| CRITICAL gate | 🟡 **advisory** | 3 (api) + 1 (web) CRITICAL remain; `continue-on-error` until cleared |
| Branch protection requires CI | ⬜ | not enabled yet |

A green local build is useful evidence, but it is not proof of a green hosted runner. Hosted runners
have different credentials, filesystem, network, CPU architecture and cache state.

---

## 7. Break it

| Fault to inject | Expected result | What it teaches |
|---|---|---|
| Change only a Markdown file | both build jobs should skip | path filters save time, but required-check configuration must tolerate skips |
| Change only `web/lib/types.ts` | only frontend job runs | path filters actually match the intended tree |
| Deliberately fail a backend test | backend job fails and uploads reports | Failsafe tests run under `verify`, not just `test` |
| Deliberately fail TypeScript | frontend stops at typecheck | steps fail fast and make the cause obvious |
| Use a dependency with a known fixed CRITICAL CVE | Trivy fails CD | the gate is real, not decorative |
| Delete or downgrade the GHCR token permission | login/push fails | `packages: write` is required |
| Change an action to a nonexistent tag | workflow fails before build | action versions are external dependencies and must be checked |

---

## 8. Interview practice

### “Why have CI if you already test locally?”

- **One-liner:** local tests prove my machine; CI proves the change in a clean, shared environment.
- **Detail:** CI removes local state, enforces the same checks for every contributor, and gives GitHub a
  merge gate.
- **Trap:** “CI guarantees production works.” No — it verifies specific checks, not real traffic,
  infrastructure, migrations or browser behavior.

### “Why separate CI and CD?”

- **One-liner:** acceptance and artifact production have different triggers and permissions.
- **Detail:** CI needs read-only source access; CD needs package write access. Keeping them separate
  limits the privileged workflow to `main`.
- **Trap:** running deployment on every PR because it is “faster feedback”. That increases secret and
  supply-chain exposure.

### “Why test with `verify` rather than `test`?”

- **One-liner:** `verify` includes the integration-test phase.
- **Detail:** Surefire handles unit tests; Failsafe handles `*IT` integration tests later in the Maven
  lifecycle.
- **Trap:** a green `mvn test` can mean your integration tests never ran.

### “Why is `latest` not enough?”

- **One-liner:** it is mutable, so you cannot prove which commit ran.
- **Detail:** SHA tags make rollbacks and incident review deterministic.
- **Trap:** using `latest` in a healthcheck failure investigation and expecting to know what changed.

### “Should vulnerability scanning block deployment?”

- **One-liner:** yes for fixable high/critical findings, with explicit exceptions where necessary.
- **Detail:** `ignore-unfixed` avoids impossible-to-fix noise, but exceptions must be reviewed, not hidden.
- **Trap:** failing on every CVE regardless of exploitability, which trains teams to bypass the scanner.

### “Why did your first Trivy tag fail?”

- **One-liner:** I had used a tag that did not exist; the repository’s real release tags are v-prefixed.
- **Detail:** I checked every action reference against the GitHub API before pushing and changed it to
  `aquasecurity/trivy-action@v0.36.0`.
- **Trap:** YAML validation cannot catch a nonexistent action tag. Static schema checks and repository
  lookup answer different questions.

---

## 9. Numbers to remember

| Figure | Value |
|---|---|
| CI jobs | 3 (`changes`, `backend`, `frontend`) |
| Full CI run (both apps built) | **71 s** — detect 6 s, frontend 56 s, backend 50 s in parallel |
| Web-only CI run | **54 s** — backend correctly skipped |
| CD run | **76 s** total — api job 73 s, web job 56 s |
| CD images | 2 (`relay-api`, `relay-web`) |
| Action references checked | 13 |
| Ecosystems watched by Dependabot | 4 |
| Findings after remediation | api 20 (17 HIGH, 3 CRITICAL) · web 21 (20 HIGH, 1 CRITICAL) |

---

## 10. What the first real run taught us

Five failures, none of them theoretical:

| Failure | Root cause | Fix |
|---|---|---|
| `trivy-action@0.28.0` never started | tag does not exist; releases are `v`-prefixed | `@v0.36.0` |
| Docker build step failed | `./mvnw` downloads its own Maven distribution; the fetch failed | call `mvn` from the `maven` base image |
| Gate failed with 31 findings | genuine CVEs, incl. Spring Security RCE | Boot 3.5.14, Tomcat 10.1.56, Next 15.5.24 |
| Ignore file had no effect on some CVEs | `ignore-unfixed` only hides findings with **no** fix anywhere | document the specific IDs in `.trivyignore` |
| Tomcat 10.1.58 would not resolve | advisory lists a version Maven Central has not published | stay on 10.1.56, record the exception with a review date |

**The honest position:** the pipeline is green, but green is not the same as clean. The gate is advisory
because 4 CRITICAL findings remain that cannot be fully remediated from the current dependency lines.
That is a tracked backlog, not a solved problem — and saying so is the difference between a demo and
something you would defend in a review.

Still not done: branch protection (required checks), image signing, and a deploy job. Those belong with
the Kubernetes and GitOps work.

---

## 11. Browser tests on the real stack (M4)

> **Status:** ✅ 16 Playwright tests pass locally against the production containers (25 s,
> twice in a row). The CI job is written and `actionlint` is clean; its first run on GitHub
> happens with the next pull request.

### What changed

A third CI job, **`e2e`**, starts the whole product the way a user meets it (PostgreSQL + the
Spring Boot image + the Next.js image, built from the pull request with `docker compose`) and
drives it with a real browser. The same job scans both freshly built images with Trivy, so a
vulnerable image fails the pull request **before** it reaches `main`. In CD the CRITICAL gate is
no longer advisory.

### Why it exists: the bug nothing else saw

On the first local run the suite failed on the landing page. The container served the
**dashboard shell at `/`**, with no landing content. Every other check was green: types, lint,
`next build` on Windows, 85 backend integration tests.

| Check | Saw the bug? | Why not |
|---|---|---|
| `tsc`, ESLint | no | the code was correct |
| `next build` on the laptop | no | different path on Windows |
| Backend ITs | no | they never render a page |
| **Playwright against the compose stack** | **yes** | it uses the image people would actually run |

Cause: the web Dockerfile built in `WORKDIR /app`. Since M3 the app also has a route folder
named `app` (`app/app/page.tsx` is `/app`). With the project itself at `/app`, `next build` on
Linux compiled `/` from the dashboard route; both pages came out at ~130 B. Moving the build to
`/srv/web` fixed it (`/` is the landing again, `/app` is titled "Dashboard · Relay"). The images
CD had published were older than the `/app` route, so nothing shipped broken.

### The decisions

| Question | Options | Chosen | Trade-off accepted |
|---|---|---|---|
| What do the tests run against? | `next dev` + `java -jar` / **the compose stack built from the PR** | compose stack | slower (images build in CI), but it tests the artefacts CD ships |
| How are tests isolated? | reset the DB between tests / **each test creates its own workspace through the public API** | own workspace | needs multi-tenancy (we have it); the shared demo workspace is only read or lightly written |
| Which browsers? | Chromium, Firefox, WebKit / **Chromium only** | Chromium | one engine; locally the same tests run in Edge via `E2E_BROWSER_CHANNEL=msedge`, no browser download |
| Flaky-test policy | no retries / **1 retry in CI, 0 locally** | 1 in CI | a test that passes only on retry is reported as *flaky* in the report, not hidden |
| Where does the security gate run? | only in CD / **on the PR images and in CD** | both | a few minutes per PR; a CVE is found before merge |

### How it works

```text
docker compose up -d --build --wait     # db + api + web, healthchecks green, demo profile on
npm ci && npx playwright install --with-deps chromium
npx playwright test                     # globalSetup polls POST /api/auth/demo until it answers 200
trivy (relay-api, relay-web)            # CRITICAL, fixed-only, .trivyignore — exit 1 fails the PR
on failure: HTML report + traces + `docker compose logs` uploaded as the `e2e-report` artefact
always: docker compose down -v
```

- `web/e2e/support.ts` → `createWorkspace()` signs a company up, creates an agent with the admin
  token and registers a customer through the portal endpoint. Every data-writing test gets its
  own tenant: no ordering between tests, no cleanup, and the suite proves tenancy on every run.
- The ticket round trip checks the internal note twice: in the page **and** in the JSON the API
  returns to the customer. The UI hiding it is not the protection; the API not sending it is.
- `forbidOnly` in CI: a forgotten `test.only` fails the build instead of silently skipping tests.

### Do it yourself

```powershell
$env:SPRING_PROFILES_ACTIVE = "dev,demo"
docker compose -f docker/docker-compose.yml up -d --build --wait
cd web
$env:E2E_BROWSER_CHANNEL = "msedge"     # or: npx playwright install chromium
npm run test:e2e                         # 16 passed
npx playwright show-report               # only when run with CI=1 (HTML reporter)
```

Lesson from the first local run: a **reused database volume** keeps old data. This laptop's
volume dated from before workspaces existed; V3 moved that data into the `demo` workspace, and
the demo seeder logged *"Live demo workspace already has data, kept as is"*. So the demo
customer had no tickets. CI starts from an empty database. Tests that need data create it.

### Break it

| Do this | Expected |
|---|---|
| Put `WORKDIR /app` back in `docker/Dockerfile.web`, rebuild `web` | `a visitor tries the live demo…` fails: the "Enter as agent" button is not on `/` |
| Add `test.only` to any test and push | CI fails immediately (`forbidOnly`) |
| Start the API without the `demo` profile | global setup fails after 3 minutes with *"POST /api/auth/demo answered HTTP 404"* and the command to fix it |

### Interview practice

**"Your unit and integration tests were green. Why add slow browser tests?"**
- *One-liner:* They test what users run (the built images behind the proxy), not the code in isolation.
- *Detail:* On their first run they caught a container-only bug: the image served the dashboard at `/`. Types, lint, a local build and 85 ITs had all passed.
- *Trap:* "Then why not only e2e?" Because they are slow and imprecise. The 85 ITs pin the API rules exactly; 16 e2e tests cover the journeys that cross layers.

**"How do you keep e2e tests independent without resetting the database?"**
- *One-liner:* Each test signs up its own workspace through the public API.
- *Detail:* Tenancy isolates the data, so tests can run in any order and never clean up.
- *Trap:* "Doesn't the database grow forever?" In CI the stack is destroyed (`down -v`) after every run.

### The gate is hard now: what turning it on found

Before removing `continue-on-error`, both images were scanned locally with the same settings as
CI (Trivy 0.76.2, CRITICAL, fixable only, our `.trivyignore`). The gate would have failed twice:

| Image | Finding | What we did |
|---|---|---|
| `relay-web` | CRITICAL in `cross-spawn` 7.0.6, inside the **npm that ships with `node:22-alpine`** (not our dependencies) | removed npm, npx, corepack and yarn from the runtime stage; it only runs `node server.js` |
| `relay-api` | CVE-2026-59313, SSE stream corruption in spring-webmvc 6.2.19; only fixed in Spring 7.0.9 (Boot 4) | accepted in `.trivyignore`: Relay has no SSE and no functional endpoints (searched the code) |

After both changes: `relay-api` and `relay-web` gate exit **0**, and the 16 e2e tests still pass on
the slimmer web image.

Two lessons worth saying out loud:
- **Scan what you ship, not what you wrote.** The web CVE was in a tool the base image carries
  but the app never runs. Removing unused software beats suppressing its findings.
- **An ignore entry is a decision, not a mute button.** Each entry names the feature the CVE
  needs, how we checked it is absent, and when to look again (2027-01-31, or as soon as someone
  adds SSE for live ticket updates).

The first local scan also failed for a boring reason: *"context deadline exceeded"*. Trivy
downloads a separate 1.5 GB Java database the first time it sees `.jar` files, and the slow
download used up its default 5-minute analysis timeout. Rerunning with the databases cached
took seconds. In CI the runner's network is fast enough that this is not an issue.

### Numbers to remember (M4)

- **16** e2e tests, **25 s** against local containers, **0** flaky across two runs.
- **1** real bug found on the first run that **4** other kinds of checks missed.
- Global setup waits up to **180 s** for the stack; CI job timeout **30 min**.
- Trivy gate: **0** fixable CRITICAL in either image; **3** accepted spring-webmvc CVEs (fix only in Boot 4).
