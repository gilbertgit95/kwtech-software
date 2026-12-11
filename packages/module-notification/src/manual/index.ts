import type { ManualSection, ManualUndocumented } from '@kwtech/module-kit';
import { NOTIFICATIONS_SECTION } from './01-notifications.js';
import { NOTIFICATION_SETTINGS_SECTION } from './02-notification-settings.js';
import { SEND_NOTIFICATIONS_SECTION } from './03-send-notifications.js';

/**
 * `@kwtech/module-notification/manual`: the notification sections of the
 * user manual's "Chat and notifications" chapter (#302, #311).
 *
 * SECTIONS, not a chapter: the app puts these beside module-chat's under one
 * heading, because a reader meets the bell and the chat button side by side.
 * The app composes the chapter; this module owns its words.
 *
 * ⚠ May import only `@kwtech/module-kit` and this module's pure files: the
 * manual's pages load it, and nothing from `/react` or `/server` may follow.
 */

export { NOTIFICATIONS_SECTION } from './01-notifications.js';
export { NOTIFICATION_SETTINGS_SECTION } from './02-notification-settings.js';
export { SEND_NOTIFICATIONS_SECTION } from './03-send-notifications.js';

/** The notification sections, in reading order. */
export const NOTIFICATION_MANUAL_SECTIONS: readonly ManualSection[] = [
  NOTIFICATIONS_SECTION,
  NOTIFICATION_SETTINGS_SECTION,
  SEND_NOTIFICATIONS_SECTION,
];

/** Every notification key has a tutorial, so nothing is left out. */
export const NOTIFICATION_MANUAL_UNDOCUMENTED: readonly ManualUndocumented[] = [];
