/**
 * The words of the manual's "who can use it" notes and "how many" tables
 * (#309), from the API's `ManualAccess`. Here, in the dependency-free core,
 * so the wording is tested once and the screen and the PDF say the same.
 */

import type { ManualAccess, ManualAccessRole, ManualLimitAccess } from './manual.js';
import type { FeatureLevel } from './types.js';

/** What the note under one tutorial says, worked out from the API's answer (#309). */
export type ManualAccessNote =
  /** The tutorial names no key: anybody who can reach the screen can do it. */
  | { kind: 'none' }
  /** The answer could not be loaded. Say so; never guess. */
  | { kind: 'unknown' }
  | { kind: 'features'; items: readonly ManualAccessNoteItem[] };

/** One key's line. */
export interface ManualAccessNoteItem {
  label: string;
  /** Who, in words: "Everyone with an account", "Workspace admin, Supervisor". */
  who: string;
  /** The plans line, or null where plans do not apply (an app-level key). */
  plans: string | null;
  /** What to do when it is missing. */
  next: string;
}

/**
 * The note for a tutorial explaining `keys`.
 *
 * Roles are filtered to the ones that MEAN something to the reader: for an
 * organization or workspace key, the organization and workspace roles (not
 * the platform's own staff, who hold nearly everything and are not who a shop
 * asks); for an app-level key, the app-level roles, because only they can.
 */
export function manualAccessNote(keys: readonly string[], access: ManualAccess | null): ManualAccessNote {
  if (keys.length === 0) return { kind: 'none' };
  if (!access) return { kind: 'unknown' };
  const items: ManualAccessNoteItem[] = [];
  for (const key of keys) {
    const feature = access.features[key];
    // A key the API does not know is a version mismatch between the two apps: say nothing rather than guess.
    if (!feature) return { kind: 'unknown' };
    const roles = rolesFor(feature.roles, feature.level, access.roles);
    items.push({
      label: feature.label,
      who: feature.everyone ? 'Everyone with an account.' : whoLine(roles, feature.level),
      plans: feature.level === 'app' || feature.everyone ? null : plansLine(feature.plans, access),
      next: nextStep(feature.level, feature.everyone),
    });
  }
  return { kind: 'features', items };
}

function rolesFor(
  keys: readonly string[],
  level: FeatureLevel,
  roles: readonly ManualAccessRole[],
): readonly ManualAccessRole[] {
  return roles.filter((role) => keys.includes(role.key) && (level === 'app') === (role.level === 'app'));
}

function whoLine(roles: readonly ManualAccessRole[], level: FeatureLevel): string {
  if (roles.length === 0) {
    return level === 'app'
      ? 'No built-in role includes it.'
      : 'No built-in role includes it. An owner can add it to a role of the organization’s own.';
  }
  const names = listOf(roles.map((role) => role.label));
  return level === 'app'
    ? `The people who run the app: ${names}.`
    : `By default, the ${names} ${roles.length === 1 ? 'role' : 'roles'}.`;
}

function plansLine(keys: readonly string[], access: ManualAccess): string {
  if (access.plans.length > 0 && access.plans.every((plan) => keys.includes(plan.key))) return 'Every plan.';
  const names = access.plans.filter((plan) => keys.includes(plan.key)).map((plan) => plan.label);
  if (names.length === 0) return 'No plan you can choose includes it. Ask whoever runs the app.';
  return `The ${listOf(names)} ${names.length === 1 ? 'plan' : 'plans'}.`;
}

function nextStep(level: FeatureLevel, everyone: boolean): string {
  if (everyone) return 'Signed in, you can do this. If you cannot, ask whoever runs the app.';
  switch (level) {
    case 'app':
      return 'Ask whoever runs the app to do it for you.';
    case 'organization':
      return 'Missing? Ask your organization’s owner for one of these roles. If your organization’s plan does not include it, the owner can change plan on the Billing page.';
    case 'workspace':
      return 'Missing? Ask your workspace admin or your organization’s owner for one of these roles. If your organization’s plan does not include it, the owner can change plan on the Billing page.';
  }
}

/** "A", "A and B", "A, B and C". */
function listOf(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** One cap, ready for a table: its rows in plan or role order, with each holder's name. */
export interface ManualLimitTable {
  label: string;
  description: string;
  /** "Plan" or "Role", the first column's heading. */
  by: 'Plan' | 'Role';
  rows: readonly { holder: string; value: string }[];
}

/**
 * The caps of the modules a chapter explains, for the table at the foot of
 * the chapter's page. Role-sourced caps appear only for the roles that set
 * one; the rest get the limit's default, which is the floor, not a number to
 * print as if somebody chose it.
 */
export function manualChapterLimits(keys: readonly string[], access: ManualAccess | null): ManualLimitTable[] {
  if (!access) return [];
  const modules = new Set(keys.map((key) => access.features[key]?.module).filter((module) => module !== undefined));
  return access.limits
    .filter((limit) => modules.has(limit.module) && limit.values.length > 0)
    .map((limit) => limitTable(limit, access));
}

function limitTable(limit: ManualLimitAccess, access: ManualAccess): ManualLimitTable {
  const name = (holder: string): string =>
    (limit.source === 'plan'
      ? access.plans.find((plan) => plan.key === holder)?.label
      : access.roles.find((role) => role.key === holder)?.label) ?? holder;
  return {
    label: limit.label,
    description: limit.description,
    by: limit.source === 'plan' ? 'Plan' : 'Role',
    rows: limit.values.map(({ holder, value }) => ({
      holder: name(holder),
      value: value === null ? 'No limit' : value.toLocaleString('en'),
    })),
  };
}
