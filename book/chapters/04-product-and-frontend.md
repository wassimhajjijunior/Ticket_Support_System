# 04 — The product: landing, live demo, workspaces and the app

> **Status:** ✅ written & verified on 2026-12-26.
> `npx tsc --noEmit` clean, `npm run lint` clean, `npm run build` green (compiled in 19.7 s).
> 30 browser checks pass in Microsoft Edge through Playwright (14 sign-up/demo/redirect flows +
> 16 ticket-page and dashboard checks). Screenshots in light and dark at 1440 px and 390 px: no
> horizontal overflow, no page errors.

---

## 1. What we built

A visitor can now land on a public page, click **one button** and use Relay as a customer, an
agent or an admin in a shared demo workspace, with no sign-up. They can then create their **own
workspace** in one form and give their customers a portal link (`/p/your-company`). Inside the
app (`/app/...`) every screen adapts to the role: customers get a calm "my requests" view,
staff get a server-paginated queue, a two-column ticket page and a dashboard, in light or dark.

## 2. Why it exists

The M3 audit found that the product worked but nobody could *try* it, and the people who did
saw the wrong things:

| Problem | What a user saw |
|---|---|
| No public page | `/` redirected straight to `/login`. A recruiter needed an account to see anything. |
| Login looked broken | After a correct password the page **stayed on `/login`**. |
| Customers saw the staff UI | Status and assignee dropdowns that answered 403, SLA timers meant for agents, a "we'll ping you" promise nothing kept. |
| Queue loaded everything | `/ticket/allTickets` fetched every ticket, then filtered in the browser. Fine with 40, wrong with 40 000. |
| Ticket page was a long stack | Description, SLA, activity and conversation as six full-width cards; Archive was a red button next to Edit. |
| Admin dashboard | A big gradient banner and decorative bars; "Open" silently left out *In progress* tickets. |

## 3. The decision

### Where the app lives: `/` public, `/app/*` private

| Option | For | Against |
|---|---|---|
| Keep the app at `/` and add `/welcome` | no moves | the public page gets the worse URL; middleware must exclude many paths |
| **Public site at `/`, app under `/app/*`** | one middleware matcher (`/app/:path*`); clear mental model | every link moves; old bookmarks need redirects |

**Chosen:** `/app/*`. The old PascalCase URLs (`/AllTickets/3`) answer **308** to the new ones in
`next.config.ts`, so nothing bookmarked breaks.

### What the middleware is (and is not)

The middleware only checks that a `token` cookie *exists* and otherwise sends you to
`/login?from=<where you were going>`. It is a **UX guard, not security**. The security boundary
is the Spring API, which verifies the JWT signature, the role and the tenant on every call (ch. 03).
A fake cookie gets you an empty shell whose first API call returns 401.

### How to sign in reliably

The login bug: the login page linked to `/`, Next.js **prefetched** that link while you were
logged out, and the middleware answered the prefetch with a redirect back to `/login`. After a
successful sign-in, a client-side `router.replace("/")` reused that cached answer, so you
"landed" on `/login` again.

| Option | For | Against |
|---|---|---|
| `router.refresh()` then `router.replace()` | stays a single-page transition | still depends on cache rules that change between Next versions |
| **Full page load: `window.location.replace(target)`** | the browser makes a fresh request carrying the new cookie; nothing cached can win | one full reload after login (≈ the cost of one page view) |

**Chosen:** full page load, plus `prefetch={false}` on links from the auth pages. The target is
passed through `safeAppTarget()` so `?from=` cannot become an open redirect.

### The live demo

| Option | For | Against |
|---|---|---|
| Print demo passwords on the login page | zero code | visitors change the password or delete data; everyone shares one broken state |
| **A separate demo tenant + `POST /auth/demo {role}`** | one click; each role is a real account; damage is contained to one workspace | more backend code |

**Chosen:** the demo tenant (slug `demo`). Three guard rails make it safe to leave open:
1. `/auth/demo` exists **only** when the `demo` Spring profile is active (404 otherwise).
2. `DemoGuard` refuses destructive or credential changes with 403 *"Not available in the live demo"*.
3. The demo workspace is wiped and reseeded every night at 03:00 UTC.

In the app, a dark **demo bar** shows "Viewing as Customer / Agent / Admin" and switches role
in place. It only appears when the current workspace slug is `demo`.

### Queue: server-side, state in the URL

| Option | For | Against |
|---|---|---|
| Fetch all, filter in the browser (before) | instant filtering | payload and memory grow with the tenant; sorting by priority was alphabetical |
| **`GET /ticket/search` + URL as the state** | constant payload (25 rows); sort/filter by the database inside the tenant filter; links are shareable | one request per change (debounced 300 ms for typing) |

Priority is sorted by **rank**, not by name: the repository builds a `CASE` expression from the
enum order, so *Urgent* comes before *High* instead of after it.

Filters change the URL with `router.replace`, not `push`: tweaking a filter does not pile up
history entries. Back takes you to the page before the queue, and coming back restores the
exact view because it is in the address.

### Design system: tokens first, dark mode without a library

| Option | For | Against |
|---|---|---|
| `next-themes` package | well known | a dependency for ~15 lines of code |
| **CSS variables on `:root` / `.dark` + Tailwind v4 `@theme inline`** | one source of truth; every component already uses `bg-surface`, `text-ink`… | we own the "no flash" script |

The look is deliberately quiet: neutral greys, **one** accent colour (cobalt), colour only where
it carries meaning (risk, breach, success). Fonts: IBM Plex Sans for the UI, Plex Mono for ids,
Instrument Serif only for marketing headlines.

Toasts use `sonner` (one small dependency) so every action confirms itself ("Status set to
Waiting", "Reply sent") without stealing focus.

## 4. How it works

**The guard** — `web/middleware.ts`:

```ts
export function middleware(request: NextRequest) {
  if (request.cookies.get("token")?.value) {
    return NextResponse.next();                       // has a session cookie: let the page load
  }
  const { pathname, search } = request.nextUrl;
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("from", `${pathname}${search}`); // come back here after login
  return NextResponse.redirect(loginUrl);
}
export const config = { matcher: ["/app/:path*"] };   // public pages never pay for it
```

**The open-redirect guard** — `web/lib/routes.ts`:

```ts
export function safeAppTarget(from: string | null): string {
  if (!from) return ROUTES.app;
  // "//evil.com" and "\evil.com" are treated by browsers as another host
  if (!from.startsWith("/") || from.startsWith("//") || from.includes("\\")) return ROUTES.app;
  if (from === ROUTES.app || from.startsWith(`${ROUTES.app}/`) || from.startsWith(`${ROUTES.app}?`)) return from;
  return ROUTES.app;                                   // anything else: the app home
}
```

**No dark-mode flash** — `web/components/theme/theme.ts`, injected in `<head>`:

```ts
export const THEME_INIT_SCRIPT =
  `(function(){try{if(localStorage.getItem("relay-theme")==="dark"){document.documentElement.classList.add("dark")}}catch(_){}})();`;
```

It runs **before the first paint**, so the `.dark` class is on `<html>` before any pixel is
drawn. `try/catch` because storage can be blocked (private mode); the fallback is light.
`<html suppressHydrationWarning>` tells React that this one attribute is expected to differ.

**The queue's URL contract** — `web/components/tickets/TicketQueueView.tsx`:

| URL key | Meaning | Default (omitted from the URL) |
|---|---|---|
| `view` | `open` (Open + In progress + Waiting), one status, or `all` | `open` |
| `q` | text or `#id` | — |
| `priority`, `assignee` (`me`, `none`, an agent id), `project` | filters | any |
| `sort` + `dir` | `dueAt`, `priority`, `createdAt`, `updatedAt` | `dueAt` ascending: nearest deadline first |
| `page` | 0-based | 0 |

`readState()` parses and **validates** the URL (an unknown `sort` falls back to the default),
`toQuery()` writes back only non-default keys, and `toSearch()` maps it to the API call.

`useSearchParams()` needs a **Suspense boundary** when the page is prerendered as static. There
are two here: `app/app/loading.tsx` (Next.js wraps every page below it in
`<Suspense fallback={<Loading />}>`) and an explicit `<Suspense>` in `app/app/tickets/page.tsx`,
so the page keeps building if someone deletes the loading file. Tested: with either one the build
passes; with neither it fails.

**Role-aware ticket page** — `web/components/tickets/TicketDetailView.tsx`:

| | Customer | Agent / Admin |
|---|---|---|
| Header | status in plain words ("The team is waiting for your reply.") | Claim (if unassigned) |
| Conversation | public replies only | replies + internal notes (amber, lock icon) |
| Composer | "Reply to the support team"; a prompt when the team is waiting on you | Reply / Internal note toggle, Ctrl+Enter |
| Right panel | handled by, priority, project, dates | status + assignee selects, requester, **SLA panel** |
| More menu | Edit, Archive (own tickets) | Edit, Archive |

The browser hides internal notes for customers, but that is not the protection: the API never
sends them to a customer (ch. 03).

**The CORS lesson (cost me an hour).** The browser calls `/api/...` on the web origin and
Next.js forwards it to Spring (`rewrites()` in `next.config.ts`). The forward keeps the
browser's `Origin` header. Spring's CORS filter compares it with `app.cors.allowed-origins`
and answers **403 "Invalid CORS request"** when it does not match. `curl` worked because curl
sends no `Origin`. Rule: `CORS_ALLOWED_ORIGINS` must contain the address people type in the
browser: `http://localhost:3000` locally, the CloudFront domain on AWS (ch. 05).

## 5. Do it yourself

From a clean clone, Docker Desktop running (PowerShell):

```powershell
# 1. Database (PostgreSQL 16 on localhost:55432, user/password tickets/tickets)
docker compose -f docker/docker-compose.dev.yml up -d

# 2. API with the demo workspace (IntelliJ: put the same variable in the run configuration)
cd app
$env:SPRING_PROFILES_ACTIVE = "dev,demo"
./mvnw spring-boot:run          # wait for "Started", then: curl http://localhost:8080/actuator/health

# 3. Web (new terminal)
cd web
npm ci
npm run dev                     # http://localhost:3000, proxies /api to localhost:8080
```

Then, in the browser:
1. `http://localhost:3000` → **Explore the live demo** → *Enter as agent*. You land on `/app`
   with the demo bar on top.
2. Tickets → click **Due** twice: the arrow flips and the URL gains `sort=dueAt&dir=desc`.
   Copy the URL into a new tab: same view.
3. Open a ticket → *Internal note* → type → **Ctrl+Enter**. A toast says "Internal note added".
4. Demo bar → **Customer**. Open the same ticket: the note is gone, there is no SLA panel.
5. Top right → dark mode. Reload: no white flash.
6. Sign out, open `/signup`, create a workspace: the portal link appears in the sidebar.

The run I verified used the same steps on other ports (API 18080, web 3100) with
`CORS_ALLOWED_ORIGINS=http://localhost:3100` and `API_ORIGIN=http://localhost:18080`.

## 6. Really ready

| Item | State | Evidence |
|---|---|---|
| Types and lint | ✅ | `npx tsc --noEmit` and `npm run lint`: 0 problems |
| Production build | ✅ | `npm run build`: 12 routes; `/app/tickets` 8.5 kB, ticket page 11.3 kB |
| Main journeys in a real browser | ✅ | 30 Playwright checks in Edge (demo per role, sign-up, portal join, deep-link return, old URL 308, note visibility, toasts, dashboard numbers = queue numbers) |
| Text contrast (WCAG AA ≥ 4.5:1) | ✅ | lowest token pair 4.58:1 (secondary text on page background, light); every pair in both themes passes |
| Keyboard | ✅ | visible focus rings, "/" focuses search, sortable headers are buttons with `aria-sort`, menus from Radix |
| Mobile | ✅ | 390 px screenshots, 0 px horizontal overflow; queue becomes a card list |
| Open redirect via `?from=` | ✅ | `safeAppTarget()` allows only `/app...` paths |
| Browser checks in CI | ⏳ M4 | the 30 checks move into `web/e2e/` and a CI job |
| Screen reader pass (NVDA) | ⏳ deferred | labels and roles are in place; not tested with a real reader |
| Token in `localStorage` | ⏳ tech debt | readable by any injected script; the fix is an httpOnly cookie set by a backend-for-frontend |
| Fonts fetched from Google at build time | ⏳ tech debt | one build failed on a flaky download; self-host the font files |
| `/auth/demo` rate limit | ⏳ tech debt | a script could mint tokens in a loop; add the login limiter to it |

## 7. Break it

| Do this | You should see | Find the cause with |
|---|---|---|
| Start the API with `CORS_ALLOWED_ORIGINS=http://example.com` | demo buttons fail; `/api/auth/demo` → 403 in DevTools | `curl -i -X POST localhost:3000/api/auth/demo -H "Origin: http://localhost:3000" -H "Content-Type: application/json" -d '{"role":"AGENT"}'` → `Invalid CORS request` |
| In DevTools, set a cookie `token=abc` and open `/app` | the shell loads, then you are sent to `/login?from=/app` | Network tab: the first API call returns 401; the interceptor in `web/app/utils/api.ts` clears the token and redirects |
| Remove the `<Suspense>` in `app/app/tickets/page.tsx` **and** delete `app/app/loading.tsx` | `npm run build` fails: *useSearchParams() should be wrapped in a suspense boundary at page "/app/tickets"*. Remove only one of them and it still builds. | the build log names the page; `loading.tsx` is itself a Suspense boundary |
| Delete `THEME_INIT_SCRIPT` from `app/layout.tsx`, choose dark, reload | the page comes back **light**: your choice is forgotten | DevTools → Application → Local Storage still says `relay-theme = dark`, but `<html>` has no `dark` class. The script is the *only* code that applies the saved choice on load, which is why it can run before paint. |
| Open `/app/tickets?page=99` | "No tickets match these filters" + *Clear filters* | the URL is the state, so clearing it fixes it |

## 8. Interview practice

**"Is your Next.js middleware your authentication?"**
- *One-liner:* No. It only decides whether to show the login page first; the API checks the token on every request.
- *Detail:* The middleware reads a cookie copy of the JWT and redirects when it is missing. The Spring API validates the signature, expiry, role and tenant for each call.
- *Trap:* "So someone can forge the cookie?" Yes, and they get an empty page. Every data call returns 401 and they are sent to login. Security never depended on it.

**"Why does the login do a full page reload?"**
- *One-liner:* To make sure the first request after sign-in carries the new cookie, instead of a cached redirect.
- *Detail:* Next.js had prefetched `/` while logged out; the cached answer was "go to /login". A client-side navigation reused it. `window.location.replace()` bypasses the client cache.
- *Trap:* "Isn't that a workaround?" It is the simplest correct fix: one reload at login costs one page view and removes a whole class of cache bugs. I also stopped prefetching from auth pages.

**"How do visitors try the product without breaking it for others?"**
- *One-liner:* A separate demo tenant, a one-click login that only exists in demo mode, guarded actions and a nightly reset.
- *Detail:* `POST /auth/demo` returns a JWT for a seeded role. `DemoGuard` blocks password changes and hard deletes. Damage stays in that tenant thanks to the tenant filter, and the scheduler reseeds at 03:00 UTC.
- *Trap:* "What stops a bot calling `/auth/demo` a million times?" Today nothing but the platform; adding the login rate limiter to it is on the tech-debt list.

**"Why put filters in the URL?"**
- *One-liner:* So a view can be shared, bookmarked and survives a refresh.
- *Detail:* The URL is parsed and validated into state; the state is the API query. There is no second copy to get out of sync.
- *Trap:* "`push` or `replace`?" `replace`: twenty filter tweaks should not mean twenty Back presses.

**"Why server-side pagination for 40 tickets?"**
- *One-liner:* Because a tenant will not stay at 40, and the database is the right place to filter and sort.
- *Detail:* 25 rows per request, sorting by indexed columns, and priority by rank. The tenant filter applies in the same query.
- *Trap:* "Your dashboard still loads all tickets." True; the breach and unassigned counts come from that list. A `/ticket/stats` field for them is the next step if tenants grow.

**"Why did the browser get 403 when curl worked?"**
- *One-liner:* CORS: the proxy forwarded the browser's `Origin`, and Spring did not allow it.
- *Detail:* Browsers send `Origin`; curl does not. Spring's CORS filter rejects a request whose origin is not listed, before the controller runs.
- *Trap:* "Why not allow `*`?" With credentials that is refused by browsers, and it would let any site drive the API from a victim's browser. List the real origin.

**"How do you know it is accessible?"**
- *One-liner:* I measured contrast, used semantic controls, and checked keyboard paths; I have not tested with a screen reader yet.
- *Detail:* Every text/background token pair is ≥ 4.5:1 in both themes (lowest 4.58:1). Sort headers expose `aria-sort`; forms have labels and `aria-invalid`; toasts don't steal focus.
- *Trap:* "Is colour the only signal for risk?" No: SLA states also carry text ("Overdue by…", "Target met") and an icon.

## Numbers to remember

- **30** browser checks green; **0** px horizontal overflow at **390** px.
- Queue: **25** rows per page, search debounced **300 ms**, default sort **nearest deadline first**.
- Contrast: lowest pair **4.58:1** (AA needs 4.5:1).
- Build: **12** routes, ticket page **11.3 kB** of its own JS, middleware **34.2 kB**.
- Demo: **3** roles one click away, **40** seeded tickets, reset **03:00 UTC** nightly.
- Old URLs answer **308** (permanent) to `/app/...`.
