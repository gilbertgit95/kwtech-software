import { APP_HUB_FEATURE } from '@kwtech/module-app-hub';
import { AUTH_FEATURE } from '@kwtech/module-auth';
import { BACKUP_FEATURE } from '@kwtech/module-backup';
import { BOOKS_ROLE_PRESETS, type BooksRolePreset } from '@kwtech/module-basic-bookkeeping';
import { STOCK_ROLE_PRESETS, type StockRolePreset } from '@kwtech/module-basic-inventory';
import { POS_ROLE_PRESETS, type PosRolePreset } from '@kwtech/module-basic-pos';
import { BOOKING_ROLE_PRESETS, type BookingRolePreset } from '@kwtech/module-booking';
import { CHAT_FEATURE, CHAT_ROLE_PRESETS } from '@kwtech/module-chat';
import { CRM_FEATURE, CRM_ROLE_PRESETS, type CrmRolePreset } from '@kwtech/module-crm';
import { FILE_ROLE_PRESETS, type FileRolePreset } from '@kwtech/module-file-manager';
import { JOBS_FEATURE } from '@kwtech/module-jobs';
import { LOCAL_NETWORK_FEATURE } from '@kwtech/module-local-network';
import { NOTE_ROLE_PRESETS, type NoteRolePreset } from '@kwtech/module-note';
import { NOTIFICATION_FEATURE, NOTIFICATION_ROLE_PRESETS } from '@kwtech/module-notification';
import { PAYROLL_FEATURE, PAYROLL_ROLE_PRESETS, type PayrollRolePreset } from '@kwtech/module-payroll';
import { FEATURE, LIMIT } from '@kwtech/module-permissions';
import { registryFeatureKeys, type SystemRoleDefinition } from '@kwtech/module-permissions/server';
import { PLATFORM_BILLING_ROLE_PRESETS, type PlatformBillingRolePreset } from '@kwtech/module-platform-billing';
import { PRINT_ROLE_PRESETS, type PrintRolePreset } from '@kwtech/module-print';
import { STUDIO_ROLE_PRESETS, type StudioRolePreset } from '@kwtech/module-print-studio';
import { QUEUE_ROLE_PRESETS, type QueueRolePreset } from '@kwtech/module-queuing-window';
import { TASK_ROLE_PRESETS, type TaskRolePreset } from '@kwtech/module-task';
import { ALL_FEATURES } from './registry.js';

/**
 * The app-level system roles THIS product has.
 *
 * Deliberately app-side, where the mechanics that write them are not. Which
 * roles exist, what they are called and what they cap is a product decision: a
 * second app composing `@kwtech/module-permissions` would want different ones,
 * and the module upserting a role called `super-admin` into every database that
 * ever adopted it would be the module deciding something that is not its.
 *
 * The upsert itself lives in the module — see `upsertSystemRole`. Definitions here,
 * mechanism there.
 */

/**
 * All access to all available features.
 *
 * Two properties of the read path make this total access rather than merely a
 * long list (both in the module's domain/grants.ts): app-level grants are
 * unioned in AFTER the subscription filter, and they apply at every scope. So a
 * super admin sees every organization regardless of what that customer bought,
 * or whether their subscription has lapsed at all.
 *
 * Derived from the COMPOSED registry on every run rather than listed, so a key
 * added by any module — not just permissions — is granted on the next sync. A
 * frozen list would leave the role named "super admin" while quietly ceasing to
 * be all-access, found out as a denied request months on.
 */
const SUPER_ADMIN: SystemRoleDefinition = {
  key: 'super-admin',
  label: 'Super admin',
  level: 'app',
  description: "The platform's own administrators: every feature, in every organization, whatever its plan.",
  /*
   * A crown: the one role that answers to nobody inside the product. It is the
   * only icon here chosen for RANK rather than for job, which is the honest
   * signal — every other role is a description of what someone does, and this
   * one is a description of what they outrank.
   */
  icon: 'crown',
  features: registryFeatureKeys(ALL_FEATURES),
  /**
   * Role-sourced limits have no "unlimited" value: `resolveLimits` takes the
   * MAX any app role assigns, and falls back to the registry floor of 1 when
   * none does. Without a row here a super admin would be capped at ONE
   * organization — so the cap is set absurdly high rather than left unsaid.
   */
  limits: { [LIMIT.userOrganizations]: 9999 },
};

/**
 * Managing your own account: edit your profile, add or remove a second factor.
 *
 * Held by every seeded role that grants anything at all, so declaring these
 * keys changed no behaviour — a withheld one is a deliberate act, not an
 * oversight. They exist so a genuinely restricted role can be expressed later:
 * an account whose identity is managed elsewhere, or a shared login nobody
 * should be able to re-name.
 *
 * Password change is deliberately absent — see module-auth's features.ts.
 */
const OWN_ACCOUNT = [
  AUTH_FEATURE.accountProfileWrite,
  AUTH_FEATURE.accountTwoFactorEnrol,
  AUTH_FEATURE.accountTwoFactorRemove,
];

/**
 * Ordinary use of chat, TAKEN FROM THE MODULE'S OWN PRESET rather than listed
 * here.
 *
 * `module-chat` ships the shape and seeds nothing — adopting chat grants nobody
 * anything until a host says who may use it, because `chat:read` is genuinely
 * deniable (a contractor account that may not message staff is a real
 * configuration). This file is that host saying so.
 *
 * ⚠ READ FROM THE PRESET, so the day chat adds a key that ordinary use needs,
 * this role gets it without anybody remembering to come here. Restating the
 * five keys would be the same list in two places, and the copy that drifts is
 * always the one without a test.
 *
 * ⚠ THROWS IF IT IS GONE. A `find` that returned undefined would seed a role
 * granting nothing, and the symptom would be every chat surface refusing
 * everybody with no error anywhere — the silent failure a seed is least able
 * to report.
 */
const CHAT_USER = (() => {
  const preset = CHAT_ROLE_PRESETS.find((one) => one.key === 'chat-user');
  if (!preset) throw new Error("module-chat no longer ships a 'chat-user' preset; app-roles.ts must be updated.");
  return preset;
})();

/**
 * Receiving your own notifications — read from the module's preset, like chat's,
 * and for the same reasons: the list lives in one place, and a preset that
 * vanished must fail the seed loudly rather than seed a role that grants
 * nothing.
 *
 * ⚠ RECEIVING only. Sending as the platform (`notification:send`) and recalling
 * (`notification:manage`) are in no preset: Super admin holds them, and so,
 * since #175, does the `platform-moderator` staff role below.
 */
const NOTIFICATION_USER = (() => {
  const preset = NOTIFICATION_ROLE_PRESETS.find((one) => one.key === 'notification-user');
  if (!preset) {
    throw new Error("module-notification no longer ships a 'notification-user' preset; app-roles.ts must be updated.");
  }
  return preset;
})();

/**
 * Billing's presets (#93, PLATFORM-BILLING-PLAN §8), read by key like chat's,
 * so the list lives in the module and a renamed preset fails the sync instead
 * of seeding a role that grants less.
 *
 * - `platform-billing-owner` is added to `organization-owner`: every
 *   organization billing key, choosing and changing the plan included (D8).
 * - `platform-billing-admin` to `organization-admin`: renew, pay and read,
 *   never choose the plan, so a lapse never waits on the owner (D8).
 * - `platform-billing-approver` becomes an APP-level role of its own, so a
 *   person can approve payments without being a super admin.
 *
 * `organization-user` and every workspace role hold none.
 */
function billingPreset(key: string): PlatformBillingRolePreset {
  const preset = PLATFORM_BILLING_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) {
    throw new Error(`module-platform-billing no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  }
  return preset;
}

const BILLING_OWNER = billingPreset('platform-billing-owner');
const BILLING_ADMIN = billingPreset('platform-billing-admin');
const BILLING_APPROVER = billingPreset('platform-billing-approver');

/**
 * An ordinary signed-in person: their own account, chat, and notifications.
 *
 * ## ⚠ IT USED TO HOLD NOTHING, AND THAT CHANGED ON 2026-09-12
 *
 * It was the control case for the whole access-checking chain — route guard,
 * page gate, component gate and API guard — and its comment said, in capitals,
 * that it must stay empty, because a role that grants nothing is the only one
 * that proves a denial is real rather than incidental.
 *
 * That was the right rule for a registry in which every key was a right over
 * the ADMIN APP. `chat:*` is the first vocabulary in this product that is not:
 * messaging a colleague is not an administrative power, and a product whose
 * ordinary signed-in person cannot use its chat has a chat nobody uses. The
 * operator asked for it directly.
 *
 * ⚠ WHAT IT COSTS, written down rather than discovered. This role no longer
 * proves that a denial is real — it proves only that ADMIN denials are, since
 * it still holds no `admin:*`, no `roles:*`, no `members:*` and nothing at
 * organization or workspace level. A genuinely empty app-level role no longer
 * exists. The file has always named its replacement: `restricted-user`, the
 * account whose identity is managed elsewhere and which withholds even the
 * `account:*` keys. It has not been created, because inventing a role nobody
 * asked for is the other way to get this wrong — see §12.53.
 */
const NORMAL_USER: SystemRoleDefinition = {
  key: 'normal-user',
  label: 'Normal user',
  level: 'app',
  description:
    'Every signed-in account: their own profile and sign-in, chat and notifications. Nothing administrative.',
  /*
   * ⚠ AN ID CARD, and it was a SPROUT — changed because the sprout was already
   * the `free` plan's icon, and the two are drawn side by side.
   *
   * The organization switcher puts a viewer's ROLE and their organization's
   * PLAN on one line, separated by a middot. A normal user on the free plan
   * therefore rendered the same glyph twice — 🌱 · 🌱 — which reads as a
   * rendering fault rather than as two facts, and the second it does register
   * as two facts it invites the wrong reading: that the role and the plan are
   * the same kind of thing. They are not. A role is given to a PERSON; a plan
   * is bought by an ORGANIZATION (see the twins rule in docs/PLAN.md §9), and
   * an icon shared between them undoes a distinction the model spends real
   * effort keeping.
   *
   * The sprout's argument was that this role is the ground floor, the shape
   * every account starts in — "starter", at the bottom of a scale beside a
   * crown. That reading was good and it is what the FREE PLAN now keeps, where
   * a growth metaphor belongs: a plan is a tier and tiers have a bottom. A role
   * that holds nothing is not a tier; it is an identity with no powers attached
   * to it, which is what an id card draws. It also sits in the same
   * person-shaped family as `user` and `user-cog` below, so the role icons read
   * as one set.
   */
  icon: 'id-card',
  /*
   * ⚠ NO ADMIN RIGHTS, STILL, and that line has not moved: adding
   * `admin:access` "just to see the dashboard" would make every denial this
   * role still demonstrates ambiguous. What it holds is what an ordinary person
   * needs to be a person here — their own account, and a way to talk to
   * somebody.
   *
   * ⚠ `chat:moderate` and `chat:remove_participant` are NOT among them. Both
   * are in the module's `chat-moderator` preset instead, and the split is the
   * point: taking somebody out of a conversation and deleting what they said
   * are powers over other people, which is exactly the kind of thing this role
   * is defined by not having.
   */
  /*
   * Notifications too, since 2026-09-25: a system that must tell people when
   * something happens cannot leave out the ordinary person it is telling.
   */
  features: [...OWN_ACCOUNT, ...CHAT_USER.features, ...NOTIFICATION_USER.features],
  /*
   * The group-chat cap comes with the keys. It matches the registry's own
   * default, restated rather than inherited for the reason the preset restates
   * it: a role that inherited its cap silently would change meaning the day the
   * default did.
   */
  limits: { [LIMIT.userOrganizations]: 5, ...CHAT_USER.limits },
};

/*
 * ── the shared presets ──────────────────────────────────────────────────────
 *
 * Organization- and workspace-level roles with `organizationId: null`, which
 * the schema defines as "a preset shared by every organization" rather than one
 * tenant's own definition. That is what makes them seedable at all: no
 * organization exists yet, and a preset does not need one.
 *
 * They are `isSystem`, so the admin screens will not edit them — a change here
 * is a change in the checkout, and `db:sync` REPLACES what they grant on every
 * run. An edit made in the UI would look saved and be reverted on the next
 * deploy, which is the trap the feature screens already document.
 *
 * Features are listed rather than derived, unlike super-admin. Deriving "every
 * organization-level key" would silently widen these roles the moment a key is
 * added — and an admin preset that grows itself is the opposite of a role that
 * describes what its holder can do.
 */

/*
 * ── THE TENANT PRESETS ARE NO LONGER EMPTY ──────────────────────────────────
 *
 * They were, deliberately, and each said so: "EMPTY until the registry has
 * features that are genuinely about running an organization." That was the
 * right call at the time — every key in the registry was a right over the ADMIN
 * APP, and handing those to a customer's preset would have decided, in a seed
 * file, what an organization administrator may do months before anything
 * enforced it.
 *
 * The `/organizations/*` area is what changed (PLAN §12.13). There is now a
 * vocabulary that is genuinely about running ONE organization —
 * `organization:read` and `organization:manage` — and every surface that reads
 * it resolves at organization or workspace level. Leaving these empty now would
 * mean the tenant screens exist and no customer can open any of them: only
 * `super-admin` would reach them, through the app-level union that exists for
 * support.
 *
 * ## Why granting `roles:read` and `subscriptions:read` here is safe
 *
 * Both also gate `/admin/roles` and `/admin/subscriptions`, which are platform
 * screens. Granting them to an ORGANIZATION-level preset does not open those:
 * `/admin/*` resolves at APP level, and an organization role does not
 * participate at app scope at all. The level is the boundary, and that is why
 * these keys can be shared between a platform screen and a tenant one without a
 * second key per audience.
 *
 * ## What deliberately stays out of all of them
 *
 *   roles:manage_app   app level — `assertRoleDefinable` refuses it outright,
 *                      and that refusal is the point: minting an app-level role
 *                      would carry a tenant's rights across every tenant.
 *   billing:manage     organization level, so it COULD go here. It does not,
 *                      because there is no tenant-facing write surface for it:
 *                      subscriptions are changed on `/admin/subscriptions`, and
 *                      billing is unbuilt (§12.40). A key granting a right with
 *                      nowhere to exercise it is the decorative coverage the
 *                      registry audit exists to prevent. Revisit when a
 *                      provider is chosen.
 *   features:read      the platform's feature registry. An organization-level
 *                      key by accident of where it is checked, not a thing a
 *                      customer has any business reading.
 */

/**
 * Runs one organization: its people, its workspaces, and what it is on.
 *
 * Everything the OWNER holds except renaming the organization. That is the one
 * split worth having between the two: an administrator who manages people and
 * workspaces every day should not also be able to change what the company is
 * called and what appears in its URLs, which every member and every link sees.
 */
const ORGANIZATION_ADMIN: SystemRoleDefinition = {
  key: 'organization-admin',
  label: 'Organization admin',
  level: 'organization',
  description:
    'Runs the organization day to day: members, their roles, workspaces, renewing and paying. Not its name or its plan.',
  icon: 'shield',
  /*
   * ⚠ NO `OWN_ACCOUNT` HERE, unlike the app-level roles above.
   *
   * The three `account:*` keys are APP level — looking after your own account
   * is not something an organization grants — so an organization-level role may
   * not carry them, and `assertRoleDefinable` refuses outright rather than
   * silently dropping them. That refusal is worth having: a preset that
   * quietly ignored three keys would read as granting them.
   *
   * Nobody loses anything by their absence. They are held through the
   * APP-level role every account has, which is where a fact about the person
   * rather than about one company belongs.
   */
  features: [
    FEATURE.organizationRead,

    // People: everything except changing what the organization is CALLED, which
    // is the owner's alone.
    FEATURE.membersRead,
    FEATURE.membersInvite,
    FEATURE.membersRemove,
    FEATURE.membersAssignRole,
    // Needed by the members screen's role picker as well as by the roles list:
    // `myOrganizationRoles` is guarded on it.
    FEATURE.rolesRead,

    // Workspaces, all four: creating, renaming and archiving are what running a
    // tenant's workspaces means.
    FEATURE.workspacesRead,
    FEATURE.workspacesCreate,
    FEATURE.workspacesUpdate,
    FEATURE.workspacesArchive,

    /*
     * WORKSPACE level, carried by an ORGANIZATION role — levels reach downward.
     * They apply inside the workspaces this holder BELONGS to and nowhere else,
     * because membership is what admits them (§12.33). An administrator who is
     * in no workspace can still create and rename them from the organization's
     * own screen, and can do nothing inside one.
     */
    FEATURE.workspaceRead,
    FEATURE.workspaceMembersAdd,
    FEATURE.workspaceMembersRemove,
    FEATURE.workspaceAssignRole,
    // The Apps page, and setting its default layout — in those same workspaces only.
    APP_HUB_FEATURE.read,
    APP_HUB_FEATURE.layoutManage,

    FEATURE.subscriptionsRead,

    // Billing: renew, pay and read, never choose the plan (D8). Works without a plan (D13).
    ...BILLING_ADMIN.features,

    /*
     * #284: link a CRM contact to an organization member — ORGANIZATION level,
     * the owner's and the admins' alone (the owner inherits it from this list).
     * The link decides what every app shows a member as their own (payslips,
     * #283), so a workspace role must never carry it.
     */
    CRM_FEATURE.linkMembers,

    // #289: your own payslips, from every workspace — as every member has (ORGANIZATION_USER).
    PAYROLL_FEATURE.viewOwn,
  ],
  limits: {},
};

/**
 * Signed in, a member, and nothing more — the organization-level counterpart of
 * `normal-user`.
 *
 * It holds `organization:read` and that is not a contradiction of what
 * `normal-user` is for. Being a member of a company and being unable to open
 * that company's page at all is not a restricted user, it is a broken one: they
 * would sign in, see their organization in the switcher, and be refused by it.
 * What they cannot do is everything else — no members screen, no workspaces
 * screen, no subscription — which is what makes this the control case it was
 * always meant to be.
 */
const ORGANIZATION_USER: SystemRoleDefinition = {
  key: 'organization-user',
  label: 'Organization user',
  level: 'organization',
  description: 'A member: opens the organization and sees its people and workspaces. Changes nothing.',
  icon: 'users',
  /*
   * `organization:read` and the two READS beside it — enough to open the
   * company, see who is in it and see its workspaces, and to change none of it.
   * That is what an ordinary member is: present, and able to find their way
   * around. No `account:*`, which are app level — see ORGANIZATION_ADMIN.
   */
  features: [
    FEATURE.organizationRead,
    FEATURE.membersRead,
    FEATURE.workspacesRead,
    FEATURE.workspaceRead,
    /*
     * #289: a member sees THEIR OWN payslips, from every workspace. The key
     * opens the page; whose payslips is the service's (the caller's alone).
     */
    PAYROLL_FEATURE.viewOwn,
  ],
  limits: {},
};

/**
 * The queue's own presets, read rather than restated — the same arrangement as
 * `CHAT_USER` above, so the day the queue changes what staff or an admin need,
 * these roles follow on the next sync. THROWS if a preset is gone, because a
 * `find` returning undefined would otherwise seed a role that quietly lost its
 * queue access.
 *
 * Granted to the EXISTING workspace roles (decided 2026-09-14): every member of
 * a workspace can staff a window, and a workspace admin runs the queue. The
 * separate "Queue staff / supervisor / admin" roles stay exported and unseeded.
 */
function queuePreset(key: string): QueueRolePreset {
  const preset = QUEUE_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset)
    throw new Error(`module-queuing-window no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * Notes' own presets, read as `queuePreset` reads the queue's, and granted to
 * the EXISTING workspace roles (NOTE-PLAN §3): every member reads and writes
 * notes (`note-user`), and a workspace admin can also bin other people's SHARED
 * notes (`note-admin`, which adds `note:manage_all`). THROWS if a preset is
 * gone, for the same reason.
 */
function notePreset(key: string): NoteRolePreset {
  const preset = NOTE_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) throw new Error(`module-note no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * The CRM's presets (#250), granted to EVERY workspace role: reading and
 * adding contacts is part of every job that sells, books or lends
 * (`crm-user`), while editing and archiving what the whole organization relies
 * on is the trusted roles' (`crm-manager`: admin and supervisor). THROWS if a
 * preset is gone.
 */
function crmPreset(key: string): CrmRolePreset {
  const preset = CRM_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) throw new Error(`module-crm no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * Tasks' own presets, read as `notePreset` reads notes' (TASK-PLAN §3): every
 * member works with tasks, owns boards and assigns others (`task-user`), and a
 * workspace admin can also delete other people's tasks and comments and take
 * over a board whose owner left (`task-admin`). THROWS if a preset is gone.
 */
function taskPreset(key: string): TaskRolePreset {
  const preset = TASK_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) throw new Error(`module-task no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * The Files app's presets (issue #138), read by key: every member uploads and
 * shares their own files (`file-user`), and a workspace admin also chooses how
 * long the workspace's files are kept (`file-admin`). THROWS if a preset is gone.
 */
function filePreset(key: string): FileRolePreset {
  const preset = FILE_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) throw new Error(`module-file-manager no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * A point-of-sale preset, read by key (POS-PLAN §4). The stores using the POS
 * have no cashiers yet, so its keys fold into the two workspace roles rather
 * than a combined role: a workspace admin is `pos-manager` (sells, discounts,
 * refunds, items, reports, settings) and a workspace user `pos-cashier` (sells
 * at the listed price, takes payment, and marks items not available — issue #37). `pos-order-taker` (takes and holds
 * orders, never takes payment; issue #23) is folded into no seeded role: a
 * store with order takers builds a role from it. THROWS if a preset is gone.
 */
function posPreset(key: string): PosRolePreset {
  const preset = POS_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) throw new Error(`module-basic-pos no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * A bookkeeping preset, read by key. The owner preset folds into the workspace
 * admin role: it alone adds investors, shares profit and pays it out, the
 * privileged acts. The supervisor is `books-bookkeeper` (issue #25): reads the
 * books, investors included, and records the day's money, but cannot change
 * who is owed what or pay anybody out. A workspace user gets NONE of it — a
 * cashier has no reason to see the books. THROWS if a preset is gone.
 */
function booksPreset(key: string): BooksRolePreset {
  const preset = BOOKS_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset)
    throw new Error(`module-basic-bookkeeping no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * A payroll preset, read by key (#283, #286). Only the workspace ADMIN holds
 * payroll (`payroll-manager`: prepare, finalize, settings): everybody's pay is
 * the most private thing in a workspace, so neither the supervisor nor staff
 * get any of it. A shop where a supervisor prepares payroll builds a role with
 * `payroll-preparer` on `/admin/roles`. Seeing one's OWN payslips is phase 5's
 * organization-level key, for every member. THROWS if a preset is gone.
 */
function payrollPreset(key: string): PayrollRolePreset {
  const preset = PAYROLL_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) throw new Error(`module-payroll no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * A stock preset, read by key (INVENTORY-PLAN §8). Folded into the two
 * workspace roles, as the point of sale's are (operator, 2026-10-21): a
 * workspace admin is `stock-manager` (items, materials lists, stock takes) and
 * a workspace user `stock-keeper` (records deliveries, corrections and waste at
 * the counter). THROWS if a preset is gone.
 */
function stockPreset(key: string): StockRolePreset {
  const preset = STOCK_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset)
    throw new Error(`module-basic-inventory no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * A booking preset, read by key (BOOKING-PLAN §5). The shops taking bookings
 * have no separate front desk yet, so its keys fold into the two workspace
 * roles, as the point of sale's do: a workspace admin is `booking-manager`
 * (everything, services and settings included) and a workspace user
 * `booking-front-desk` (sees the day, makes, moves and cancels bookings).
 * THROWS if a preset is gone.
 */
function bookingPreset(key: string): BookingRolePreset {
  const preset = BOOKING_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) throw new Error(`module-booking no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * A print studio preset, read by key (PRINT-STUDIO-PLAN §4), and granted to the
 * EXISTING workspace roles as notes' are: every member uses the studio and
 * keeps layouts of their own (`studio-user`), and a workspace admin can also
 * change other people's SHARED layouts and read everybody's print history
 * (`studio-admin`, which adds `studio:manage_all`). THROWS if a preset is gone.
 */
function studioPreset(key: string): StudioRolePreset {
  const preset = STUDIO_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) throw new Error(`module-print-studio no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * A printing preset, read by key (PRINT-STUDIO-PLAN §10), and granted to the
 * EXISTING workspace roles as the studio's are: every member sees which
 * printers the workspace has (`print-user`), and a workspace admin can also
 * pair a computer and revoke one (`print-admin`, which adds the privileged
 * `print:manage_agents` — a paired computer receives the workspace's print
 * jobs). THROWS if a preset is gone.
 */
function printPreset(key: string): PrintRolePreset {
  const preset = PRINT_ROLE_PRESETS.find((one) => one.key === key);
  if (!preset) throw new Error(`module-print no longer ships a '${key}' preset; app-roles.ts must be updated.`);
  return preset;
}

/**
 * Runs one workspace.
 *
 * EMPTY, and the registry explains why: `workspaces:share` is the only
 * WORKSPACE-level key that exists — `workspaces:access_all` and
 * `workspaces:manage` are both organization-level, because seeing or creating
 * every workspace is a decision the organization makes, not one a single
 * workspace makes about itself. There is not yet a vocabulary for what running
 * a workspace means, so this grants nothing until there is.
 */
const WORKSPACE_ADMIN: SystemRoleDefinition = {
  key: 'workspace-admin',
  label: 'Workspace admin',
  level: 'workspace',
  description:
    "The shop's owner or manager: everything, including members, settings, investors, payouts and pairing printers.",
  /*
   * ⚠ A PERSON WITH A COG, and it was the WORKSPACE glyph — changed because
   * that glyph already names the workspace NAV GROUP, and the two appear
   * together.
   *
   * The drawer heads its Workspace section with that icon and the workspace
   * selector draws this role's badge a few pixels above it, so one drawing
   * meant "the place you are in" and "what you are in it" at the same time. A
   * reader cannot tell which, and the failure is quiet: nothing looks broken,
   * the icon simply stops carrying information.
   *
   * A ROLE ICON SHOULD DRAW THE PERSON, NOT THE PLACE. That is the rule the
   * rest of this file follows without having said so — `user` for the workspace
   * member, `users` for the organization admin, a crown for the super admin —
   * and this was the one exception. `user-cog` puts it back in the family and
   * pairs it with `user` below: the same person, one of them able to change
   * things.
   */
  icon: 'user-cog',
  /*
   * `workspaces:share` and nothing else, which is the whole vocabulary a
   * workspace has: it is the only WORKSPACE-level key in the registry, because
   * every other question — creating a workspace, renaming one, who is in the
   * organization — is one the organization answers, not one a single workspace
   * answers about itself.
   *
   * It is what lets somebody add a colleague to THIS workspace and grant them a
   * role there, from `/organizations/:id/workspaces/:wsId`. That page resolves
   * at workspace level, so this grant applies in the workspace the holder is
   * standing in and in no other — the first thing in this codebase for which
   * that is actually true, since nothing resolved a workspace-level request
   * before the tenant screens.
   *
   * It carries no `organization:read`, deliberately. A workspace role that
   * opened the ORGANIZATION would be a workspace deciding something about its
   * parent. In practice its holders also hold an organization role, and that is
   * where the right to open the company comes from.
   */
  features: [
    FEATURE.workspaceRead,
    FEATURE.workspaceMembersAdd,
    FEATURE.workspaceMembersRemove,
    FEATURE.workspaceAssignRole,
    // The whole queue: serve, assign windows, manage lines and windows, start and stop.
    ...queuePreset('queue-admin').features,
    // The Apps page, and its default layout for everybody here.
    APP_HUB_FEATURE.read,
    APP_HUB_FEATURE.layoutManage,
    // Notes, and binning anybody's shared note.
    ...notePreset('note-admin').features,
    // The organization's contacts and companies: adding, and editing and archiving them.
    ...crmPreset('crm-manager').features,
    // Task boards, and deleting anybody's tasks or taking over an orphaned board.
    ...taskPreset('task-admin').features,
    // The point of sale: selling, discounts, refunds, items, reports and settings.
    ...posPreset('pos-manager').features,
    // The books: cash on hand, recording money, investors and sharing profit.
    ...booksPreset('books-owner').features,
    // Payroll: employees, runs, finalizing them, and the settings.
    ...payrollPreset('payroll-manager').features,
    // Stock: what is counted, what each product uses up, deliveries, waste and stock takes.
    ...stockPreset('stock-manager').features,
    // Booking: the day, the bookings, and what can be booked when.
    ...bookingPreset('booking-manager').features,
    // The print studio: layouts, anybody's shared ones, and everybody's print history.
    ...studioPreset('studio-admin').features,
    // Printing: seeing the printers, and pairing or revoking the computers that print.
    ...printPreset('print-admin').features,
    // Files: uploading and sharing their own, and how long everybody's are kept.
    ...filePreset('file-admin').features,
  ],
  limits: {},
};

/**
 * Runs the day in one workspace: the shift lead, the person in charge when the
 * owner is not there (issue #25, PLAN §13 2026-11-07).
 *
 * ## ⚠ WORKSPACE ROLES ARE TIERS OF TRUST, NOT JOBS PER SUB-APP
 *
 * A member holds ONE workspace role (PLAN §12.32), so a role per sub-app would
 * need a combined role for every mix of jobs a person does. Each of the three
 * workspace roles instead covers EVERY sub-app at one level of trust, and the
 * organization's plan decides which sub-apps the workspace has. So the only
 * question when assigning one is how far the person is trusted:
 *
 *   Workspace admin  everything, including members, settings and investors
 *   Supervisor       the money-sensitive acts of a day: discounts, refunds,
 *                    reports, stock takes, recording cash, starting and
 *                    stopping the queue. No members, no settings, no paying investors
 *   Staff            serves customers and records their own work
 *
 * It exists because with only the other two, a refund meant making the shift
 * lead an admin (who can then add members and pay profit out) or
 * calling the owner. A job that fits none of the three (an order taker who
 * never handles money) is a role an admin builds, not a fourth seeded one.
 *
 * ⚠ EVERY KEY COMES FROM A PRESET, one per module, read by key — never trimmed
 * here. `pos-supervisor` exists for that reason. `catalogue-levels.test.ts`
 * pins which preset each tier reads, so a preset change shows as a failing
 * test rather than a silent change of rights.
 */
const WORKSPACE_SUPERVISOR: SystemRoleDefinition = {
  key: 'workspace-supervisor',
  label: 'Supervisor',
  level: 'workspace',
  description:
    'The shift lead: discounts, refunds, reports, stock takes, recording cash and running the queue. Not members, settings or payouts.',
  /*
   * A person with a tick: someone who signs off. Distinct from the admin's cog
   * (who configures) and the staff's plain person, and used by no other role,
   * so the three badges in the workspace selector read as three different
   * things.
   */
  icon: 'user-check',
  features: [
    FEATURE.workspaceRead,
    // Serves, assigns windows, starts and stops the queue. Does not manage lines or windows.
    ...queuePreset('queue-supervisor').features,
    APP_HUB_FEATURE.read,
    // Their own and shared notes; binning other people's is the admin's.
    ...notePreset('note-user').features,
    // The organization's contacts and companies: adding, and fixing them when they are wrong.
    ...crmPreset('crm-manager').features,
    // Task boards, and deleting anybody's tasks or taking over an orphaned board.
    ...taskPreset('task-admin').features,
    // Discounts, refunds, items and reports. Not the store settings every till shares.
    ...posPreset('pos-supervisor').features,
    // Sees the books and records money in and out. Cannot add investors, share profit or pay it out.
    ...booksPreset('books-bookkeeper').features,
    // Items, materials lists and stock takes, as well as deliveries and waste.
    ...stockPreset('stock-manager').features,
    // The bookings, services and hours.
    ...bookingPreset('booking-manager').features,
    // Their own layouts and print history.
    ...studioPreset('studio-user').features,
    // Sees the printers. Pairing a computer (which then receives print jobs) stays the admin's.
    ...printPreset('print-user').features,
    // Uploads and shares their own files. How long files are kept stays the admin's.
    ...filePreset('file-user').features,
  ],
  limits: {},
};

/**
 * A member of one workspace, serving customers: labelled "Staff" since issue
 * #25. The key stays `workspace-user`, because renaming a role key is a data
 * migration (every membership and the `workspace.member_role` default point at
 * it) for a change only people read.
 */
const WORKSPACE_USER: SystemRoleDefinition = {
  key: 'workspace-user',
  label: 'Staff',
  level: 'workspace',
  description:
    'Serves customers: sells at the listed price, takes payment, works the queue and bookings. No discounts, refunds or books.',
  icon: 'user',
  /*
   * `workspace:read` and nothing else. It was empty, and that was right while
   * opening a workspace took no key — membership is structural, from
   * PermWorkspaceMember, and this role existed to say "in it, with no rights of
   * their own".
   *
   * The atomic split gave opening one its own key, so an empty role would now
   * mean a member who is in a workspace and cannot open it. Read is what "in
   * it, with no rights of their own" has to carry.
   */
  // Plus the queue's staff preset: see the queue and serve at a window they are assigned to,
  // and the Apps page the queue is reached from.
  // Plus notes (read and write their own and shared ones), task boards, and selling at the POS.
  features: [
    FEATURE.workspaceRead,
    ...queuePreset('queue-staff').features,
    APP_HUB_FEATURE.read,
    ...notePreset('note-user').features,
    // Finding and adding contacts; changing them is a supervisor's.
    ...crmPreset('crm-user').features,
    ...taskPreset('task-user').features,
    // Sells at the listed price and takes payment: no discounts, refunds, costs or reports.
    ...posPreset('pos-cashier').features,
    // Records deliveries, corrections and waste. No items, materials lists or stock takes.
    ...stockPreset('stock-keeper').features,
    // Works the bookings: sees the day, makes, moves and cancels them. No services, hours or settings.
    ...bookingPreset('booking-front-desk').features,
    // Lays photos out and keeps layouts of their own; sees their own print history only.
    ...studioPreset('studio-user').features,
    // Sees which computers and printers the workspace has. Cannot pair or revoke one.
    ...printPreset('print-user').features,
    // Uploads files, shares and deletes their own.
    ...filePreset('file-user').features,
  ],
  limits: {},
};

/**
 * Owns one organization. EMPTY, like every other preset here.
 *
 * It briefly carried all ten features an organization-level role can reach.
 * Those are rights over the ADMIN APP — billing, the feature registry, roles,
 * members — which is not the same thing as owning an organization. Handing them
 * to a preset now would decide, in a seed file and by accident, what an owner is
 * allowed to do, long before anything enforces it.
 *
 * The role exists so the SHAPE is real. What it grants is a separate decision,
 * and an empty list is the honest placeholder for one not yet made.
 *
 * ## What to give it, when organization features exist
 *
 * An organization role applies at organization AND workspace scope
 * (`composeContext`), so its grants are already true inside every workspace its
 * holder BELONGS TO. That needs no feature at all.
 *
 * ⚠ It does not let them into workspaces they were never added to. Workspace
 * membership is required and no role widens it (docs/PLAN.md §13, 2026-09-07) —
 * `workspaces:access_all` used to be that route and has been removed. An owner
 * who should see every workspace is added to every workspace, which is one
 * mechanism instead of two and leaves "why can they see this" with one answer.
 *
 * Levels now reach downward, so an organization role may also carry
 * workspace-level keys such as `workspaces:share`. It may NEVER carry
 * `roles:manage_app`, which is app level — `assertRoleDefinable` refuses it,
 * and that refusal is the point: minting an app-level role would let a tenant
 * administrator carry their own organization's rights across every tenant.
 */
const ORGANIZATION_OWNER: SystemRoleDefinition = {
  key: 'organization-owner',
  label: 'Organization owner',
  level: 'organization',
  description:
    'Owns the organization: everything an admin does, plus renaming it and choosing, changing or cancelling its plan.',
  icon: 'organization',
  /*
   * The admin's list plus `organization:manage` — the right to rename the
   * company and change the key in its URLs.
   *
   * That is the ORGANIZATION-level key, one letter from the app-level
   * `organizations:manage` that lets support rename ANY tenant. The two are
   * separate on purpose and neither stands in for the other; an organization
   * role could not carry the app-level one even if this file asked it to,
   * because a role may only collect features at its own level.
   */
  features: [
    ...new Set([
      ...ORGANIZATION_ADMIN.features,
      FEATURE.organizationUpdate,
      // Every billing key: subscribe, change plan, replace and cancel are the owner's alone (D8).
      ...BILLING_OWNER.features,
    ]),
  ],
  limits: {},
};

/**
 * The platform's billing staff (#93): the queue, approving and rejecting,
 * voiding. APP level, which is what keeps an organization's owner from
 * holding it through their own organization (plan §8). The settings and the
 * prices stay with `super-admin`.
 *
 * The preset's keys plus Normal user's: this comment used to say a person
 * given it "keeps their normal-user role, since roles add up", and they did
 * not. A person holds one app role, and granting this one removed the other
 * (#175, see `staffFeatures` below).
 */
const BILLING_APPROVER_ROLE: SystemRoleDefinition = {
  key: BILLING_APPROVER.key,
  label: BILLING_APPROVER.label,
  level: 'app',
  description:
    'Platform billing staff: approve or reject plan requests and payments, and void them. Not the prices or billing settings.',
  icon: BILLING_APPROVER.icon,
  features: staffFeatures(BILLING_APPROVER.features),
  limits: { ...NORMAL_USER.limits },
};

/*
 * ── PLATFORM STAFF (#175, part of #25) ──────────────────────────────────────
 *
 * Between Super admin (everything) and Normal user (nothing administrative):
 * one role per staff job, each with only that job's keys.
 *
 * ⚠ ONLY APP-LEVEL KEYS. An app-level grant applies in EVERY organization and
 * is unioned in after the plan filter (domain/grants.ts), so a staff role
 * carrying `pos:refund` would let its holder refund in every shop on the
 * platform, whatever the shop bought. Staff help tenants by entering them
 * (`platform:support_access`), not by holding tenant rights.
 * `staff-roles.test.ts` enforces it.
 *
 * ⚠ SUPER ADMIN KEEPS, alone, every power over the whole platform or all of its
 * data: defining features, roles and plans, giving app roles, the defaults
 * every new account gets, renaming any organization, suspending accounts,
 * adjusting subscriptions by hand, billing settings, and downloading, deleting
 * or restoring backups (a download is every row, password hashes included).
 * The audit test pins that list, so moving a key out of it is a decision made
 * in a diff rather than by accident.
 */

/**
 * A person holds ONE app-level role: `assignAppRole` replaces whatever they
 * held. So a staff role is not added beside Normal user, it REPLACES it, and
 * must carry Normal user's keys itself or the person loses their own account,
 * chat and notifications on the day they are made staff. Billing approver had
 * exactly that fault until #175. The limits are Normal user's for the same
 * reason.
 */
function staffFeatures(...jobs: readonly (readonly string[])[]): string[] {
  return [...new Set([...NORMAL_USER.features, ...jobs.flat()])];
}

/**
 * The module's own `chat-moderator` preset, read by key like `chat-user` and
 * throwing for the same reason if it is gone.
 */
const CHAT_MODERATOR = (() => {
  const preset = CHAT_ROLE_PRESETS.find((one) => one.key === 'chat-moderator');
  if (!preset) throw new Error("module-chat no longer ships a 'chat-moderator' preset; app-roles.ts must be updated.");
  return preset;
})();

/**
 * Helping a customer's people: enter their organization, look them up, and get
 * them signed in again (a reset email, ending sessions, removing a lost second
 * factor). The catalogue only to read, so they can explain what a plan or a
 * role gives, never change it. NOT `users:disable`: suspending an account is a
 * decision about a customer, not help for one.
 */
const PLATFORM_SUPPORT: SystemRoleDefinition = {
  key: 'platform-support',
  label: 'Support',
  level: 'app',
  description:
    "Platform staff who help customers: enter any organization, find accounts and get people signed in again. Can't change roles, plans or settings.",
  icon: 'lifebuoy',
  features: staffFeatures([
    FEATURE.platformSupportAccess,
    FEATURE.organizationsRead,
    AUTH_FEATURE.usersRead,
    AUTH_FEATURE.usersUpdate,
    FEATURE.plansRead,
    FEATURE.defaultsRead,
    FEATURE.featuresRead,
  ]),
  limits: { ...NORMAL_USER.limits },
};

/**
 * Keeping the server running: background processes, making a backup, and the
 * local network page. Never downloading, deleting or restoring a backup: those
 * are all of the data, or losing it.
 */
const PLATFORM_OPERATIONS: SystemRoleDefinition = {
  key: 'platform-operations',
  label: 'Operations',
  level: 'app',
  description:
    "Platform staff who keep the server running: background processes, making backups and the local network. Can't download or restore a backup.",
  icon: 'server',
  features: staffFeatures([
    ...Object.values(JOBS_FEATURE),
    BACKUP_FEATURE.read,
    BACKUP_FEATURE.create,
    LOCAL_NETWORK_FEATURE.read,
  ]),
  limits: { ...NORMAL_USER.limits },
};

/**
 * Chat and platform notices: the module's moderator preset, running any group
 * without being in it (which reads no message), and sending or recalling a
 * notification as the platform (docs/NOTIFICATIONS-PLAN.md §18 left the
 * sender undecided; this is the decision).
 */
const PLATFORM_MODERATOR: SystemRoleDefinition = {
  key: 'platform-moderator',
  label: 'Moderator',
  level: 'app',
  description:
    'Platform staff who look after chat and notices: remove messages and people, run any group, send and recall platform notifications.',
  icon: 'shield',
  features: staffFeatures(CHAT_MODERATOR.features, [
    CHAT_FEATURE.manageAll,
    NOTIFICATION_FEATURE.send,
    NOTIFICATION_FEATURE.manage,
  ]),
  limits: { ...NORMAL_USER.limits, ...CHAT_MODERATOR.limits },
};

export const APP_ROLES: readonly SystemRoleDefinition[] = [
  SUPER_ADMIN,
  NORMAL_USER,
  ORGANIZATION_OWNER,
  ORGANIZATION_ADMIN,
  ORGANIZATION_USER,
  WORKSPACE_ADMIN,
  WORKSPACE_SUPERVISOR,
  WORKSPACE_USER,
  BILLING_APPROVER_ROLE,
  PLATFORM_SUPPORT,
  PLATFORM_OPERATIONS,
  PLATFORM_MODERATOR,
];

/** Named so the demo-user seeder does not repeat the string. */
export const NORMAL_USER_KEY = NORMAL_USER.key;

/** Named so the grant seeder does not repeat the string. */
export const SUPER_ADMIN_KEY = SUPER_ADMIN.key;
