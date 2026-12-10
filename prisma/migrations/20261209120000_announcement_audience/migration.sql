-- CreateTable
CREATE TABLE "_AnnouncementAudience" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_AnnouncementAudience_A_fkey" FOREIGN KEY ("A") REFERENCES "Announcement" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_AnnouncementAudience_B_fkey" FOREIGN KEY ("B") REFERENCES "EmployeeType" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "_AnnouncementAudience_AB_unique" ON "_AnnouncementAudience"("A", "B");

-- CreateIndex
CREATE INDEX "_AnnouncementAudience_B_index" ON "_AnnouncementAudience"("B");

