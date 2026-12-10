-- AlterTable
ALTER TABLE "Bid" ADD COLUMN "jobUrlKey" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Interview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "scheduledAt" DATETIME NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 30,
    "companyName" TEXT NOT NULL,
    "recruiterName" TEXT,
    "recruiterEmail" TEXT,
    "receivedMail" TEXT,
    "meetingUrl" TEXT,
    "notes" TEXT,
    "result" TEXT NOT NULL DEFAULT 'PENDING',
    "bidId" TEXT,
    "ownerId" TEXT NOT NULL,
    "createdById" TEXT,
    "reminded1dAt" DATETIME,
    "reminded1hAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Interview_bidId_fkey" FOREIGN KEY ("bidId") REFERENCES "Bid" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Interview_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Interview_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Interview" ("bidId", "companyName", "createdAt", "durationMinutes", "id", "meetingUrl", "notes", "ownerId", "receivedMail", "recruiterEmail", "recruiterName", "reminded1dAt", "reminded1hAt", "result", "scheduledAt", "type", "updatedAt") SELECT "bidId", "companyName", "createdAt", "durationMinutes", "id", "meetingUrl", "notes", "ownerId", "receivedMail", "recruiterEmail", "recruiterName", "reminded1dAt", "reminded1hAt", "result", "scheduledAt", "type", "updatedAt" FROM "Interview";
DROP TABLE "Interview";
ALTER TABLE "new_Interview" RENAME TO "Interview";
CREATE INDEX "Interview_scheduledAt_idx" ON "Interview"("scheduledAt");
CREATE INDEX "Interview_ownerId_scheduledAt_idx" ON "Interview"("ownerId", "scheduledAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Bid_jobUrlKey_idx" ON "Bid"("jobUrlKey");

-- Data: bid permissions were split into create / edit / delete (own vs all).
-- Types that could "create and edit bids" keep being able to create.
INSERT OR IGNORE INTO "TypePermission" ("typeId", "permission")
SELECT "typeId", 'bids.create' FROM "TypePermission" WHERE "permission" = 'bids.edit';
INSERT OR IGNORE INTO "UserPermission" ("userId", "permission", "granted")
SELECT "userId", 'bids.create', "granted" FROM "UserPermission" WHERE "permission" = 'bids.edit';
