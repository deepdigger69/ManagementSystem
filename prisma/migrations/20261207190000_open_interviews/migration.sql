-- CreateTable
CREATE TABLE "_InterviewSkips" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_InterviewSkips_A_fkey" FOREIGN KEY ("A") REFERENCES "Interview" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_InterviewSkips_B_fkey" FOREIGN KEY ("B") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Interview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "scheduledAt" DATETIME,
    "linkType" TEXT NOT NULL DEFAULT 'MEETING',
    "bookingUrl" TEXT,
    "durationMinutes" INTEGER NOT NULL DEFAULT 30,
    "companyName" TEXT NOT NULL,
    "recruiterName" TEXT,
    "recruiterEmail" TEXT,
    "receivedMail" TEXT,
    "meetingUrl" TEXT,
    "notes" TEXT,
    "result" TEXT NOT NULL DEFAULT 'PENDING',
    "bidId" TEXT,
    "ownerId" TEXT,
    "createdById" TEXT,
    "reminded1dAt" DATETIME,
    "reminded1hAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Interview_bidId_fkey" FOREIGN KEY ("bidId") REFERENCES "Bid" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Interview_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Interview_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Interview" ("bidId", "companyName", "createdAt", "createdById", "durationMinutes", "id", "meetingUrl", "notes", "ownerId", "receivedMail", "recruiterEmail", "recruiterName", "reminded1dAt", "reminded1hAt", "result", "scheduledAt", "type", "updatedAt") SELECT "bidId", "companyName", "createdAt", "createdById", "durationMinutes", "id", "meetingUrl", "notes", "ownerId", "receivedMail", "recruiterEmail", "recruiterName", "reminded1dAt", "reminded1hAt", "result", "scheduledAt", "type", "updatedAt" FROM "Interview";
DROP TABLE "Interview";
ALTER TABLE "new_Interview" RENAME TO "Interview";
CREATE INDEX "Interview_scheduledAt_idx" ON "Interview"("scheduledAt");
CREATE INDEX "Interview_ownerId_scheduledAt_idx" ON "Interview"("ownerId", "scheduledAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "_InterviewSkips_AB_unique" ON "_InterviewSkips"("A", "B");

-- CreateIndex
CREATE INDEX "_InterviewSkips_B_index" ON "_InterviewSkips"("B");
