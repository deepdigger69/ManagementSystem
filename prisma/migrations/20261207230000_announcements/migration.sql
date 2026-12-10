-- CreateTable
CREATE TABLE "Announcement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "important" BOOLEAN NOT NULL DEFAULT false,
    "authorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Announcement_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Announcement_createdAt_idx" ON "Announcement"("createdAt");

-- Default permissions: admins read and post; Bidder and Caller types read.
INSERT OR IGNORE INTO "RolePermission" ("role", "permission") VALUES ('ADMIN', 'announcements.view'), ('ADMIN', 'announcements.post');
INSERT OR IGNORE INTO "TypePermission" ("typeId", "permission")
  SELECT "id", 'announcements.view' FROM "EmployeeType" WHERE "name" IN ('Bidder', 'Caller');
