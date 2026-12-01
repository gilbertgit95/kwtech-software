-- DropIndex
DROP INDEX "books_investor_workspaceId_nameKey_key";

-- AlterTable
ALTER TABLE "books_investor" ADD COLUMN     "companyName" TEXT,
ADD COLUMN     "crmCompanyId" TEXT,
ADD COLUMN     "crmCompanyKey" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "crmContactId" TEXT,
ADD COLUMN     "crmDetailId" TEXT;

-- AlterTable
ALTER TABLE "books_loan" ADD COLUMN     "borrowerCompanyName" TEXT,
ADD COLUMN     "crmCompanyId" TEXT,
ADD COLUMN     "crmContactId" TEXT,
ADD COLUMN     "crmDetailId" TEXT;

-- CreateIndex
CREATE INDEX "books_investor_workspaceId_nameKey_idx" ON "books_investor"("workspaceId", "nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "books_investor_workspaceId_crmContactId_crmCompanyKey_key" ON "books_investor"("workspaceId", "crmContactId", "crmCompanyKey");

-- CreateIndex
CREATE INDEX "books_loan_workspaceId_crmContactId_idx" ON "books_loan"("workspaceId", "crmContactId");

