-- Whoever claimed the name marked as the pod creator's own made the pod, so they are an owner of it. Until now they were joined to the pod as a plain member.
UPDATE "pod_members" AS member
SET "role" = 'owner'
FROM "players" AS player
WHERE
  player."pod_id" = member."pod_id" AND
  player."account_id" = member."user_id" AND
  player."is_creator" AND
  member."role" <> 'owner';
