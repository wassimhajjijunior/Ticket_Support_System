# Interview bank — security & multi-tenancy

Answers are written to be **spoken**. Details live in `chapters/03-security-and-tenancy.md`.

---

**1. "Walk me through how a request is authorized in your API."**
"The JWT filter validates the signature and expiry, then loads the user and builds a principal
that carries the user's role and workspace id. Hibernate reads that workspace id for every query,
so other workspaces' data never loads. In the service, one `TicketAccess` method checks that a
customer only touches tickets they created. Staff-only endpoints also have `@PreAuthorize` on the
controller. Three layers: authentication, tenant filter, object ownership."

**2. "Authentication vs authorization?"**
"Authentication: who are you — the JWT. Authorization: what are you allowed to do with *this*
object. My original bug was authorization: any logged-in customer could edit anyone's ticket."

**3. "How would an attacker try to read another company's data, and what stops them?"**
"Guess ticket ids, or pass another workspace's project or agent id in a request body. Ids from
another workspace load as empty, so the attacker gets a 404 like for a missing ticket. And if code
ever tried to save a comment against another workspace's ticket, PostgreSQL rejects it through a
composite foreign key on (ticket_id, organization_id)."

**4. "Why not a database per customer?"**
"Per-customer databases mean N migrations, N connection pools and N backups. That's the right
call for a few large regulated tenants, not for a free sign-up flow. A shared schema with a tenant
column scales to thousands of small tenants. The trade-off is that isolation depends on the
filter, which is why I added database constraints and tests that go through the HTTP API."

**5. "What does 'fail closed' mean in your code?"**
"If no user is logged in and nobody explicitly asked for system scope, the tenant resolver returns
an id that matches no rows. A forgotten code path returns nothing instead of everything."

**6. "JWT weaknesses in your setup?"** (be honest)
"The token lives one hour and can't be revoked before it expires. The fix is a 15-minute access
token plus a rotating refresh token stored server-side, which I've listed as the next security
step. The browser also keeps the token in localStorage; an httpOnly cookie behind a
backend-for-frontend would remove XSS token theft."

**7. "How do you stop brute force on login?"**
"At most 5 failures per username and IP per 15 minutes, then 429 with Retry-After, even if the
password is right. Otherwise the limiter would leak when a guess succeeded. The tricky part is the
client IP behind proxies: Tomcat only trusts X-Forwarded-For hops from private networks, so behind
CloudFront you'd see the edge IP. You read CloudFront's viewer-address header instead, and that is
only safe because the load balancer accepts traffic from CloudFront alone."

**8. "How do you know your isolation actually works?"**
"Integration tests create two workspaces and replay ten different calls on workspace A's ticket
with workspace B's admin token. All must be 404. I also upgraded a real PostgreSQL database that
already had data and checked that the old data stayed in its workspace."
