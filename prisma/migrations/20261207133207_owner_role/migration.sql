-- This is an empty migration.
-- Data: the oldest active admin becomes the owner.
UPDATE "User" SET "role" = 'OWNER'
WHERE "id" = (SELECT "id" FROM "User" WHERE "role" = 'ADMIN' AND "isActive" = 1 ORDER BY "createdAt" ASC LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM "User" WHERE "role" = 'OWNER');
