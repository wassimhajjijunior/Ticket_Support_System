-- tickets.description and comments.content were mapped with @Lob. On PostgreSQL, Hibernate stores
-- a @Lob String as a large object: the TEXT column only kept the object's id (e.g. '16600') and
-- the real text lived in pg_largeobject. SQL could not read or search it, and deleting a row left
-- the large object behind. The mapping is plain TEXT from now on; this moves the existing text
-- back into the columns and frees the large objects it came from.
--
-- A value is treated as a large-object id only if it is all digits, fits in an oid, AND a large
-- object with that id exists. Any other value is real text and is left untouched.
-- Nested CASE because PostgreSQL does not promise the order of AND conditions, and the casts
-- must never run on text that is not a number in the oid range.

CREATE TEMPORARY TABLE lob_refs (source TEXT NOT NULL, row_id BIGINT NOT NULL, lob OID NOT NULL);

INSERT INTO lob_refs (source, row_id, lob)
SELECT 'tickets', candidate.id, candidate.lob
FROM (SELECT id,
             CASE WHEN description ~ '^[0-9]{1,10}$' THEN
                 CASE WHEN description::bigint BETWEEN 1 AND 4294967295 THEN description::bigint::oid END
             END AS lob
      FROM tickets) AS candidate
WHERE candidate.lob IS NOT NULL
  AND EXISTS (SELECT 1 FROM pg_largeobject_metadata m WHERE m.oid = candidate.lob);

INSERT INTO lob_refs (source, row_id, lob)
SELECT 'comments', candidate.id, candidate.lob
FROM (SELECT id,
             CASE WHEN content ~ '^[0-9]{1,10}$' THEN
                 CASE WHEN content::bigint BETWEEN 1 AND 4294967295 THEN content::bigint::oid END
             END AS lob
      FROM comments) AS candidate
WHERE candidate.lob IS NOT NULL
  AND EXISTS (SELECT 1 FROM pg_largeobject_metadata m WHERE m.oid = candidate.lob);

UPDATE tickets t
SET description = convert_from(lo_get(r.lob), 'UTF8')
FROM lob_refs r
WHERE r.source = 'tickets' AND r.row_id = t.id;

UPDATE comments c
SET content = convert_from(lo_get(r.lob), 'UTF8')
FROM lob_refs r
WHERE r.source = 'comments' AND r.row_id = c.id;

SELECT lo_unlink(lob) FROM (SELECT DISTINCT lob FROM lob_refs) AS used;

DROP TABLE lob_refs;
