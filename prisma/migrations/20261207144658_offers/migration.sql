-- CreateTable
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bidId" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "position" TEXT,
    "employmentType" TEXT NOT NULL,
    "workMode" TEXT,
    "location" TEXT,
    "payAmount" REAL,
    "payPeriod" TEXT,
    "payCurrency" TEXT NOT NULL DEFAULT 'USD',
    "offeredAt" DATETIME NOT NULL,
    "deadline" DATETIME,
    "startDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Offer_bidId_fkey" FOREIGN KEY ("bidId") REFERENCES "Bid" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Offer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Offer_bidId_key" ON "Offer"("bidId");

-- CreateIndex
CREATE INDEX "Offer_offeredAt_idx" ON "Offer"("offeredAt");

-- CreateIndex
CREATE INDEX "Offer_status_idx" ON "Offer"("status");

-- Data: bidders and callers see the offers they worked on.
INSERT OR IGNORE INTO "TypePermission" ("typeId", "permission")
SELECT "id", 'offers.view' FROM "EmployeeType" WHERE "name" IN ('Bidder', 'Caller');
