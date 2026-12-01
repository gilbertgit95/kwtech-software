-- AlterTable
ALTER TABLE "stock_move" ADD COLUMN     "crmCompanyId" TEXT,
ADD COLUMN     "crmContactId" TEXT,
ADD COLUMN     "crmDetailId" TEXT,
ADD COLUMN     "supplierCompanyName" TEXT;

-- CreateIndex
CREATE INDEX "stock_move_workspaceId_crmContactId_idx" ON "stock_move"("workspaceId", "crmContactId");

