-- #286: payroll joins the existing Pro and Custom plans, ONCE.
--
-- Why a migration: `createPlanIfAbsent` never rewrites a plan that exists, so
-- every database seeded before payroll would read "Your plan does not include
-- this" on Pro. A migration runs exactly once, so an operator who later takes
-- payroll off a plan is never overruled on the next deploy. Basic and Free do
-- not get it (operator, 2026-12-06: "above basic").
--
-- The feature rows exist only so the plan rows' foreign keys hold; `db:sync`
-- (after every deploy) writes their real labels and descriptions.
INSERT INTO "perm_feature" ("key", "module", "label", "description", "isPrivileged")
VALUES
  ('payroll:view', 'payroll', 'See payroll', 'Open the payroll app.', false),
  ('payroll:prepare', 'payroll', 'Prepare payroll', 'Manage employees and draft runs.', false),
  ('payroll:finalize', 'payroll', 'Finalize payroll', 'Finalize, reopen, void and correct runs.', true)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "perm_plan_feature" ("planKey", "featureKey")
SELECT p."key", f."key"
FROM "perm_plan" p
CROSS JOIN (VALUES ('payroll:view'), ('payroll:prepare'), ('payroll:finalize')) AS f("key")
WHERE p."key" IN ('pro', 'enterprise')
ON CONFLICT DO NOTHING;

-- The caps the seeder gives new Pro and Custom plans (`seed/plans.ts`).
INSERT INTO "perm_plan_limit" ("planKey", "limitKey", "value")
SELECT p."key", 'payroll:employees', CASE p."key" WHEN 'pro' THEN 100 ELSE 5000 END
FROM "perm_plan" p
WHERE p."key" IN ('pro', 'enterprise')
ON CONFLICT DO NOTHING;
