# Interview bank — database lessons

Answers are written to be **spoken**. The details are in `PROGRESS.md` (2026-12-25 entries).

---

**1. "Your tests use H2. Isn't that risky?"**
"Yes, and I have two concrete examples. All 85 integration tests were green on H2, but a smoke
test on a real PostgreSQL 16 container found two bugs. First, the demo seeder crashed on a
migrated database, because the V2 migration had already inserted SLA policies that H2 never
had. Second, ticket text was stored as PostgreSQL large objects. H2 is fast for the API rules,
but anything that touches migrations or column types gets a run on real PostgreSQL before I
call it done. Testcontainers in CI is the next step."

**2. "What was the large-object bug?"**
"`@Lob` on a String. On PostgreSQL, Hibernate stores it as a large object: the TEXT column only
held a number like 16600, the object's id, and the real text lived in `pg_largeobject`. The app
read it back fine, so nobody noticed. But SQL search found nothing, reports and psql saw numbers,
and every delete *and every update* left an orphaned object behind, because Hibernate writes a
new object on each update. The fix was to drop `@Lob`, since a TEXT column already holds any
length in PostgreSQL, and to add a data migration."

**3. "How do you write a data migration you trust?"**
"Three rules. Only touch rows you can prove are affected: a value counted as a large-object id
only if it was all digits, fit in an oid, and that object actually existed. Make the guards
impossible to skip: I used nested CASE, because PostgreSQL doesn't promise the order it evaluates
AND conditions in, and a cast on normal text would crash the migration. And test it on data made
by the old build: I seeded with the old jar, planted tricky rows like '7' and a 12-digit number,
upgraded, and checked that the text came back with accents and emoji, the tricky rows were
untouched, and the only large objects left were orphans."

**4. "Why didn't the migration delete the orphans too?"**
"A migration runs on every environment, including ones I can't see. I only delete what I can
attribute to a row. Orphans could, in theory, belong to something else in that database. They
cost a few kilobytes, and `vacuumlo` clears them by hand if needed."

### Numbers to remember
- **141** large objects before, **5** orphans after, **0** referenced.
- V4 ran in **0.089 s** on 41 tickets and 99 comments.
- **2** real bugs that H2 could not show.
