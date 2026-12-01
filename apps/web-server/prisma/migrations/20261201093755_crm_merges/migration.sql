-- AlterTable
ALTER TABLE "crm_contact" ADD COLUMN     "mergedIntoId" TEXT;

-- CreateTable
CREATE TABLE "crm_merge" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "keptContactId" TEXT NOT NULL,
    "mergedContactId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_merge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_merge_step" (
    "mergeId" TEXT NOT NULL,
    "app" TEXT NOT NULL,
    "moved" INTEGER NOT NULL DEFAULT 0,
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_merge_step_pkey" PRIMARY KEY ("mergeId","app")
);

-- CreateIndex
CREATE UNIQUE INDEX "crm_merge_mergedContactId_key" ON "crm_merge"("mergedContactId");

-- CreateIndex
CREATE INDEX "crm_merge_organizationId_completedAt_idx" ON "crm_merge"("organizationId", "completedAt");

-- AddForeignKey
ALTER TABLE "crm_merge_step" ADD CONSTRAINT "crm_merge_step_mergeId_fkey" FOREIGN KEY ("mergeId") REFERENCES "crm_merge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

