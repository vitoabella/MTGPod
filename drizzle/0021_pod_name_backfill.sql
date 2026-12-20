-- Pods used to have a free-text name and a random address (the slug). A pod's
-- name is its address now, and it must read DisplayName#HashtagName: letters,
-- digits, hyphens and underscores around one #. Each existing pod keeps its
-- name as the display half, with its spaces kept as underscores and any other
-- mark dropped, and takes "pod" as its hashtag half. Two pods that end up with
-- the same name, ignoring case, are told apart by a number on the hashtag half.
WITH cleaned AS (
  SELECT
    "id",
    "created_at",
    btrim(
      regexp_replace(
        regexp_replace(btrim("name"), '[^A-Za-z0-9 _-]+', '', 'g'),
        '[ _]+',
        '_',
        'g'
      ),
      '_'
    ) AS "display"
  FROM "pods"
),
numbered AS (
  SELECT
    "id",
    "display",
    row_number() OVER (PARTITION BY lower("display") ORDER BY "created_at", "id") AS "copy"
  FROM cleaned
)
UPDATE "pods"
SET "name" = coalesce(nullif(numbered."display", ''), 'Pod') || '#' || CASE WHEN numbered."copy" = 1 THEN 'pod' ELSE 'pod' || numbered."copy" END
FROM numbered
WHERE "pods"."id" = numbered."id";
