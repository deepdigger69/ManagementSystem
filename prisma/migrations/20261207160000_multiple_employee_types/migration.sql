-- One person can now have several employee types (e.g. Bidder and Caller).
-- CreateTable
CREATE TABLE "_EmployeeTypeToUser" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_EmployeeTypeToUser_A_fkey" FOREIGN KEY ("A") REFERENCES "EmployeeType" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_EmployeeTypeToUser_B_fkey" FOREIGN KEY ("B") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Data: keep everyone's current type (one type per person until now).
INSERT INTO "_EmployeeTypeToUser" ("A", "B")
SELECT "employeeTypeId", "id" FROM "User" WHERE "employeeTypeId" IS NOT NULL;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'EMPLOYEE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "name" TEXT,
    "telegram" TEXT,
    "whatsapp" TEXT,
    "phone" TEXT,
    "otherContacts" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("createdAt", "email", "id", "isActive", "name", "nickname", "otherContacts", "passwordHash", "phone", "role", "telegram", "updatedAt", "whatsapp") SELECT "createdAt", "email", "id", "isActive", "name", "nickname", "otherContacts", "passwordHash", "phone", "role", "telegram", "updatedAt", "whatsapp" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "_EmployeeTypeToUser_AB_unique" ON "_EmployeeTypeToUser"("A", "B");

-- CreateIndex
CREATE INDEX "_EmployeeTypeToUser_B_index" ON "_EmployeeTypeToUser"("B");

