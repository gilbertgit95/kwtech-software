-- CreateEnum
CREATE TYPE "CrmDetailKind" AS ENUM ('mobile', 'telephone', 'email', 'address', 'facebook', 'messenger', 'instagram', 'whatsapp', 'viber', 'telegram');

-- CreateEnum
CREATE TYPE "CrmSubject" AS ENUM ('contact', 'company', 'company_contact', 'detail');

-- CreateTable
CREATE TABLE "crm_contact" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 1,
    "archivedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crm_contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_company" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 1,
    "archivedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crm_company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_company_contact" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 1,
    "archivedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crm_company_contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_detail" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "kind" "CrmDetailKind" NOT NULL,
    "value" TEXT NOT NULL,
    "valueKey" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "primary" BOOLEAN NOT NULL DEFAULT false,
    "contactId" TEXT,
    "companyContactId" TEXT,
    "companyId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "archivedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crm_detail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_change" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "subject" "CrmSubject" NOT NULL,
    "subjectId" TEXT NOT NULL,
    "contactId" TEXT,
    "companyId" TEXT,
    "field" TEXT NOT NULL,
    "fromValue" TEXT,
    "toValue" TEXT,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "crm_contact_organizationId_archivedAt_nameKey_idx" ON "crm_contact"("organizationId", "archivedAt", "nameKey");

-- CreateIndex
CREATE INDEX "crm_contact_organizationId_createdById_createdAt_idx" ON "crm_contact"("organizationId", "createdById", "createdAt");

-- CreateIndex
CREATE INDEX "crm_company_organizationId_archivedAt_nameKey_idx" ON "crm_company"("organizationId", "archivedAt", "nameKey");

-- CreateIndex
CREATE INDEX "crm_company_organizationId_createdById_createdAt_idx" ON "crm_company"("organizationId", "createdById", "createdAt");

-- CreateIndex
CREATE INDEX "crm_company_contact_companyId_idx" ON "crm_company_contact"("companyId");

-- CreateIndex
CREATE INDEX "crm_company_contact_organizationId_archivedAt_idx" ON "crm_company_contact"("organizationId", "archivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "crm_company_contact_contactId_companyId_key" ON "crm_company_contact"("contactId", "companyId");

-- CreateIndex
CREATE INDEX "crm_detail_organizationId_valueKey_idx" ON "crm_detail"("organizationId", "valueKey");

-- CreateIndex
CREATE INDEX "crm_detail_contactId_idx" ON "crm_detail"("contactId");

-- CreateIndex
CREATE INDEX "crm_detail_companyContactId_idx" ON "crm_detail"("companyContactId");

-- CreateIndex
CREATE INDEX "crm_detail_companyId_idx" ON "crm_detail"("companyId");

-- CreateIndex
CREATE INDEX "crm_change_organizationId_contactId_createdAt_idx" ON "crm_change"("organizationId", "contactId", "createdAt");

-- CreateIndex
CREATE INDEX "crm_change_organizationId_companyId_createdAt_idx" ON "crm_change"("organizationId", "companyId", "createdAt");

-- AddForeignKey
ALTER TABLE "crm_company_contact" ADD CONSTRAINT "crm_company_contact_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "crm_contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_company_contact" ADD CONSTRAINT "crm_company_contact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "crm_company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_detail" ADD CONSTRAINT "crm_detail_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "crm_contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_detail" ADD CONSTRAINT "crm_detail_companyContactId_fkey" FOREIGN KEY ("companyContactId") REFERENCES "crm_company_contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_detail" ADD CONSTRAINT "crm_detail_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "crm_company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ⚠ EXACTLY ONE OWNER per detail (#250): the contact as themselves, the
-- contact at a company, or the company. Prisma cannot declare a CHECK, so it
-- is added here by hand; the wrong state is then unstorable, not merely
-- unlikely. `num_nonnulls` counts the owners that are set.
ALTER TABLE "crm_detail"
  ADD CONSTRAINT "crm_detail_one_owner"
  CHECK (num_nonnulls("contactId", "companyContactId", "companyId") = 1);
