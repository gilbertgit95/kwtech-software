-- AlterEnum
ALTER TYPE "CrmDetailKind" ADD VALUE 'website';

-- AlterTable
ALTER TABLE "crm_company" ADD COLUMN     "countryCode" TEXT,
ADD COLUMN     "registrationKey" TEXT,
ADD COLUMN     "registrationNumber" TEXT,
ADD COLUMN     "taxId" TEXT,
ADD COLUMN     "taxIdKey" TEXT;

-- AlterTable
ALTER TABLE "crm_contact" ADD COLUMN     "birthday" TEXT,
ADD COLUMN     "countryCode" TEXT,
ADD COLUMN     "nickname" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "nicknameKey" TEXT NOT NULL DEFAULT '';

-- CreateIndex
CREATE INDEX "crm_company_organizationId_registrationKey_idx" ON "crm_company"("organizationId", "registrationKey");

-- CreateIndex
CREATE INDEX "crm_company_organizationId_taxIdKey_idx" ON "crm_company"("organizationId", "taxIdKey");


-- Backfill (#268): every contact and company that existed before was a shop's
-- in the Philippines. New ones start as PH in the form and may be changed or
-- cleared; the column itself has no default, so "no country" stays possible.
UPDATE "crm_contact" SET "countryCode" = 'PH' WHERE "countryCode" IS NULL;
UPDATE "crm_company" SET "countryCode" = 'PH' WHERE "countryCode" IS NULL;
