/**
 * `@kwtech/module-auth/manual` — this module's part of the user manual's
 * Administration chapter (#302, #311).
 *
 * May import only `@kwtech/module-kit` and this module's own pure files
 * (`../features.js`): the manual's pages are server-rendered from it, and a
 * framework import here would drag React or Nest into every reader of the
 * prose.
 *
 * A CORE module exports SECTIONS, not a chapter: Administration is composed
 * by the app from the sections of several modules. Signing in and the account
 * pages are not here either: the app's own Getting started chapter tells them,
 * beside the header and the Apps page a reader meets with them.
 */

import type { ManualSection, ManualUndocumented } from '@kwtech/module-kit';
import { AUTH_FEATURE } from '../features.js';
import { AUTH_PLATFORM_USERS_SECTION } from './01-platform-users.js';

export * from './01-platform-users.js';

/** The sections, in reading order. */
export const AUTH_MANUAL_SECTIONS: readonly ManualSection[] = [AUTH_PLATFORM_USERS_SECTION];

/** Where a reader of Administration is sent for the account keys. */
const IN_GETTING_STARTED = 'Explained in Getting started → Your account.';

/**
 * The `account:*` keys: a person's own profile and two-step verification,
 * whose tutorials are in the app's Getting started chapter, because every
 * account holder reads them and Administration is for the few who run it.
 */
export const AUTH_MANUAL_UNDOCUMENTED: readonly ManualUndocumented[] = [
  { key: AUTH_FEATURE.accountProfileWrite, reason: IN_GETTING_STARTED },
  { key: AUTH_FEATURE.accountTwoFactorEnrol, reason: IN_GETTING_STARTED },
  { key: AUTH_FEATURE.accountTwoFactorRemove, reason: IN_GETTING_STARTED },
];
