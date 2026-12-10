-- Data only: callers attend interviews; bidders only bid.
INSERT OR IGNORE INTO "TypePermission" ("typeId", "permission")
SELECT "id", 'interviews.attend' FROM "EmployeeType" WHERE "name" = 'Caller';
