-- Data only: plans are for bidders. Callers no longer have "View own plan"
-- (people who are Bidder & Caller still get it from the Bidder type).
DELETE FROM "TypePermission"
WHERE "permission" = 'plans.view'
  AND "typeId" IN (SELECT "id" FROM "EmployeeType" WHERE "name" = 'Caller');
