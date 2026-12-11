/**
 * `@kwtech/module-permissions/manual` — this module's part of the user
 * manual's Administration chapter (#302, #311).
 *
 * May import only `@kwtech/module-kit` and this module's own pure files
 * (`../feature-keys.js`): the manual's pages are server-rendered from it, and
 * a framework import here would drag React or Nest into every reader of the
 * prose.
 *
 * A CORE module exports SECTIONS, not a chapter: Administration is composed
 * by the app from the sections of several modules (this one, module-auth's
 * Users pages, billing, backups and the rest), because a reader meets them as
 * one back office, not as the modules that happen to draw it.
 */

import type { ManualSection, ManualUndocumented } from '@kwtech/module-kit';
import { PERMISSIONS_ORGANIZATIONS_SECTION } from './01-organizations.js';
import { PERMISSIONS_ORGANIZATION_SETTINGS_SECTION } from './02-organization-settings.js';
import { PERMISSIONS_MEMBERS_SECTION } from './03-members-and-invitations.js';
import { PERMISSIONS_WORKSPACES_SECTION } from './04-workspaces.js';
import { PERMISSIONS_WORKSPACE_MEMBERS_SECTION } from './05-workspace-members.js';
import { PERMISSIONS_ROLES_SECTION } from './06-roles.js';
import { PERMISSIONS_PLATFORM_ORGANIZATIONS_SECTION } from './07-platform-organizations.js';
import { PERMISSIONS_SUBSCRIPTIONS_SECTION } from './08-subscriptions.js';
import { PERMISSIONS_PLANS_SECTION } from './09-plans.js';
import { PERMISSIONS_FEATURE_REGISTRY_SECTION } from './10-feature-registry.js';
import { PERMISSIONS_DEFAULTS_SECTION } from './11-defaults.js';

export * from './01-organizations.js';
export * from './02-organization-settings.js';
export * from './03-members-and-invitations.js';
export * from './04-workspaces.js';
export * from './05-workspace-members.js';
export * from './06-roles.js';
export * from './07-platform-organizations.js';
export * from './08-subscriptions.js';
export * from './09-plans.js';
export * from './10-feature-registry.js';
export * from './11-defaults.js';

/**
 * The sections, in reading order: a business's own organization first (what
 * most readers came for), then the platform staff's pages.
 */
export const PERMISSIONS_MANUAL_SECTIONS: readonly ManualSection[] = [
  PERMISSIONS_ORGANIZATIONS_SECTION,
  PERMISSIONS_ORGANIZATION_SETTINGS_SECTION,
  PERMISSIONS_MEMBERS_SECTION,
  PERMISSIONS_WORKSPACES_SECTION,
  PERMISSIONS_WORKSPACE_MEMBERS_SECTION,
  PERMISSIONS_ROLES_SECTION,
  PERMISSIONS_PLATFORM_ORGANIZATIONS_SECTION,
  PERMISSIONS_SUBSCRIPTIONS_SECTION,
  PERMISSIONS_PLANS_SECTION,
  PERMISSIONS_FEATURE_REGISTRY_SECTION,
  PERMISSIONS_DEFAULTS_SECTION,
];

/**
 * Keys no tutorial explains, with why. Empty: every key of `FEATURE_REGISTRY`
 * has a screen, or (support access, platform roles) a tutorial that explains
 * what it changes on the screens it touches. Kept as an export so the app
 * composes every module the same way, and so the next key without a screen
 * has an obvious place to be listed.
 */
export const PERMISSIONS_MANUAL_UNDOCUMENTED: readonly ManualUndocumented[] = [];
