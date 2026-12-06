-- CreateEnum
CREATE TYPE "PayrollBooksState" AS ENUM ('none', 'posted', 'not_posted', 'not_connected');

-- AlterEnum
ALTER TYPE "BooksEntryKind" ADD VALUE 'payroll';

-- AlterTable
ALTER TABLE "payroll_run" ADD COLUMN     "booksNote" TEXT,
ADD COLUMN     "booksState" "PayrollBooksState" NOT NULL DEFAULT 'none',
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "paidById" TEXT,
ADD COLUMN     "paidPlace" TEXT;


-- #288: `payroll:pay` joins the plans that already sell payroll, ONCE (as
-- `payroll_in_plans` did for the first keys). The feature row exists only so
-- the plan rows' foreign key holds; `db:sync` writes its real label.
INSERT INTO "perm_feature" ("key", "module", "label", "description", "isPrivileged")
VALUES ('payroll:pay', 'payroll', 'Pay payroll', 'Mark runs paid, recording them in the books.', true)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "perm_plan_feature" ("planKey", "featureKey")
SELECT "planKey", 'payroll:pay' FROM "perm_plan_feature" WHERE "featureKey" = 'payroll:finalize'
ON CONFLICT DO NOTHING;
