-- AlterTable
ALTER TABLE "pos_customer" ADD COLUMN     "crmContactId" TEXT;

-- AlterTable
ALTER TABLE "pos_order" ADD COLUMN     "crmCompanyId" TEXT,
ADD COLUMN     "crmContactId" TEXT,
ADD COLUMN     "crmDetailId" TEXT,
ADD COLUMN     "customerCompanyName" TEXT;

-- CreateIndex
CREATE INDEX "pos_order_workspaceId_crmContactId_createdAt_idx" ON "pos_order"("workspaceId", "crmContactId", "createdAt");
