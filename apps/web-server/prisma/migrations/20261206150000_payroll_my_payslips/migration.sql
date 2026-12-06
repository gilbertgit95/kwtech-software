-- #289: "My payslips" (`payroll:view_own`) joins EVERY existing plan, ONCE.
--
-- Every plan, Free and Basic included, so a downgrade never takes away what
-- somebody was paid: the key only reads payslips that exist, and making new
-- ones still needs Pro. A migration because `createPlanIfAbsent` never
-- rewrites a plan that exists; once, so an operator who later takes it off a
-- plan is not overruled on the next deploy.
--
-- The feature row exists only so the plan rows' foreign key holds; `db:sync`
-- writes its real label, description and level (organization). The
-- organization roles get it from `db:sync` too (system roles are synced).
INSERT INTO "perm_feature" ("key", "module", "label", "description", "isPrivileged")
VALUES ('payroll:view_own', 'payroll', 'See my payslips', 'See and print your own payslips.', false)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "perm_plan_feature" ("planKey", "featureKey")
SELECT p."key", 'payroll:view_own' FROM "perm_plan" p
ON CONFLICT DO NOTHING;
