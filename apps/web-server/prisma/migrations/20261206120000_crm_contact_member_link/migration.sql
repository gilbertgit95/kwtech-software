-- #284: the one link between a CRM contact and an organization member (bare user id, no foreign key).
-- NULLs never collide, so every unlinked contact passes the unique.
-- AlterTable
ALTER TABLE "crm_contact" ADD COLUMN     "userId" TEXT;
-- CreateIndex
CREATE UNIQUE INDEX "crm_contact_organizationId_userId_key" ON "crm_contact"("organizationId", "userId");
