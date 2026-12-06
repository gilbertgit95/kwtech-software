-- #284: `crm:link_members` joins every plan that already sells the CRM, ONCE.
--
-- Why a migration and not the `crm:plans` sync step: that step brings in only
-- plans with NO CRM at all, so every plan seeded since #250 would never get the
-- new key, and the owner and admins would read "Your plan does not include
-- this". A migration runs exactly once per database, so an operator who later
-- takes the key off a plan is never overruled on the next deploy.
--
-- The feature row is created here only so the plan row's foreign key holds;
-- `db:sync` (which runs after every deploy) writes its real label and
-- description, as it does for every key.
INSERT INTO "perm_feature" ("key", "module", "label", "description", "isPrivileged")
VALUES ('crm:link_members', 'crm', 'Link CRM contacts to accounts', 'Say which organization member a CRM contact is.', true)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "perm_plan_feature" ("planKey", "featureKey")
SELECT "planKey", 'crm:link_members' FROM "perm_plan_feature" WHERE "featureKey" = 'crm:use'
ON CONFLICT DO NOTHING;
