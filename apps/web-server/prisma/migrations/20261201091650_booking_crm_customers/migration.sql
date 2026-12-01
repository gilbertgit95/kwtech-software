-- AlterTable
ALTER TABLE "booking_appointment" DROP COLUMN "customerId",
ADD COLUMN     "crmCompanyId" TEXT,
ADD COLUMN     "crmContactId" TEXT,
ADD COLUMN     "crmDetailId" TEXT,
ADD COLUMN     "customerCompanyName" TEXT;

-- CreateIndex
CREATE INDEX "booking_appointment_workspaceId_crmContactId_idx" ON "booking_appointment"("workspaceId", "crmContactId");

