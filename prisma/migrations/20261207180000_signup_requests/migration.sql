-- CreateTable
CREATE TABLE "SignupRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'EMPLOYEE',
    "telegram" TEXT,
    "whatsapp" TEXT,
    "phone" TEXT,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "decidedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "_EmployeeTypeToSignupRequest" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_EmployeeTypeToSignupRequest_A_fkey" FOREIGN KEY ("A") REFERENCES "EmployeeType" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_EmployeeTypeToSignupRequest_B_fkey" FOREIGN KEY ("B") REFERENCES "SignupRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SignupRequest_email_key" ON "SignupRequest"("email");

-- CreateIndex
CREATE UNIQUE INDEX "_EmployeeTypeToSignupRequest_AB_unique" ON "_EmployeeTypeToSignupRequest"("A", "B");

-- CreateIndex
CREATE INDEX "_EmployeeTypeToSignupRequest_B_index" ON "_EmployeeTypeToSignupRequest"("B");
