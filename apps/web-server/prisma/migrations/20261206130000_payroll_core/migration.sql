-- CreateEnum
CREATE TYPE "PayrollBasis" AS ENUM ('salary', 'daily', 'hourly');

-- CreateEnum
CREATE TYPE "PayrollFrequency" AS ENUM ('weekly', 'semi_monthly', 'monthly');

-- CreateEnum
CREATE TYPE "PayrollRunStatus" AS ENUM ('draft', 'finalized', 'paid', 'voided');

-- CreateEnum
CREATE TYPE "PayrollLineKind" AS ENUM ('addition', 'deduction');

-- CreateTable
CREATE TABLE "payroll_employee" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "crmContactId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" TEXT NOT NULL DEFAULT '',
    "basis" "PayrollBasis" NOT NULL,
    "frequency" "PayrollFrequency" NOT NULL,
    "rate" INTEGER NOT NULL,
    "startDay" DATE NOT NULL,
    "endDay" DATE,
    "frequencySince" DATE,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_recurring_line" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "kind" "PayrollLineKind" NOT NULL,
    "label" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_recurring_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_run" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "frequency" "PayrollFrequency" NOT NULL,
    "periodFrom" DATE NOT NULL,
    "periodTo" DATE NOT NULL,
    "payDay" DATE NOT NULL,
    "status" "PayrollRunStatus" NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 1,
    "reopened" INTEGER NOT NULL DEFAULT 0,
    "correctsRunId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "finalizedAt" TIMESTAMP(3),
    "finalizedById" TEXT,
    "voidedAt" TIMESTAMP(3),
    "voidedById" TEXT,
    "voidReason" TEXT,

    CONSTRAINT "payroll_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_payslip" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "crmContactId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" TEXT NOT NULL DEFAULT '',
    "basis" "PayrollBasis" NOT NULL,
    "rate" INTEGER NOT NULL,
    "coveredFrom" DATE NOT NULL,
    "coveredTo" DATE NOT NULL,
    "periodDays" INTEGER NOT NULL,
    "coveredDays" INTEGER NOT NULL,
    "dayHundredths" INTEGER NOT NULL DEFAULT 0,
    "hourMinutes" INTEGER NOT NULL DEFAULT 0,
    "overtimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "overtimeBp" INTEGER NOT NULL,
    "baseOverride" INTEGER,
    "base" INTEGER NOT NULL,
    "overtime" INTEGER NOT NULL DEFAULT 0,
    "gross" INTEGER NOT NULL,
    "additions" INTEGER NOT NULL DEFAULT 0,
    "deductions" INTEGER NOT NULL DEFAULT 0,
    "net" INTEGER NOT NULL,
    "selfEdited" BOOLEAN NOT NULL DEFAULT false,
    "memberUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_payslip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_line" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "payslipId" TEXT NOT NULL,
    "kind" "PayrollLineKind" NOT NULL,
    "label" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "recurring" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_line_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_change" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_change_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_settings" (
    "workspaceId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "weekStartsOn" INTEGER NOT NULL DEFAULT 1,
    "overtimeBp" INTEGER NOT NULL DEFAULT 12500,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payroll_settings_pkey" PRIMARY KEY ("workspaceId")
);

-- CreateIndex
CREATE INDEX "payroll_employee_organizationId_crmContactId_idx" ON "payroll_employee"("organizationId", "crmContactId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_employee_workspaceId_crmContactId_key" ON "payroll_employee"("workspaceId", "crmContactId");

-- CreateIndex
CREATE INDEX "payroll_recurring_line_employeeId_idx" ON "payroll_recurring_line"("employeeId");

-- CreateIndex
CREATE INDEX "payroll_run_organizationId_idx" ON "payroll_run"("organizationId");

-- CreateIndex
CREATE INDEX "payroll_run_workspaceId_periodFrom_idx" ON "payroll_run"("workspaceId", "periodFrom");

-- CreateIndex
CREATE INDEX "payroll_run_workspaceId_frequency_periodFrom_idx" ON "payroll_run"("workspaceId", "frequency", "periodFrom");

-- CreateIndex
CREATE INDEX "payroll_payslip_employeeId_coveredFrom_idx" ON "payroll_payslip"("employeeId", "coveredFrom");

-- CreateIndex
CREATE INDEX "payroll_payslip_organizationId_memberUserId_idx" ON "payroll_payslip"("organizationId", "memberUserId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_payslip_runId_employeeId_key" ON "payroll_payslip"("runId", "employeeId");

-- CreateIndex
CREATE INDEX "payroll_line_payslipId_idx" ON "payroll_line"("payslipId");

-- CreateIndex
CREATE INDEX "payroll_change_runId_createdAt_idx" ON "payroll_change"("runId", "createdAt");

-- AddForeignKey
ALTER TABLE "payroll_recurring_line" ADD CONSTRAINT "payroll_recurring_line_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "payroll_employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_payslip" ADD CONSTRAINT "payroll_payslip_runId_fkey" FOREIGN KEY ("runId") REFERENCES "payroll_run"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_payslip" ADD CONSTRAINT "payroll_payslip_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "payroll_employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_line" ADD CONSTRAINT "payroll_line_payslipId_fkey" FOREIGN KEY ("payslipId") REFERENCES "payroll_payslip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_change" ADD CONSTRAINT "payroll_change_runId_fkey" FOREIGN KEY ("runId") REFERENCES "payroll_run"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

