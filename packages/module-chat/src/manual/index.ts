import type { ManualSection, ManualUndocumented } from '@kwtech/module-kit';
import { CHAT_FEATURE } from '../feature-keys.js';
import { CHAT_SECTION } from './01-chat.js';
import { CONVERSATION_SETTINGS_SECTION } from './02-conversation-settings.js';
import { CHAT_PREFERENCES_SECTION } from './03-chat-preferences.js';

/**
 * `@kwtech/module-chat/manual`: chat's sections of the user manual's "Chat and
 * notifications" chapter (#302, #311).
 *
 * SECTIONS, not a chapter: the app puts chat and module-notification's
 * sections under one heading, because a reader meets the two header buttons
 * side by side. The app composes the chapter; this module owns its words.
 *
 * ⚠ May import only `@kwtech/module-kit` and this module's pure files: the
 * manual's pages load it, and nothing from `/react` or `/server` may follow.
 */

export { CHAT_SECTION } from './01-chat.js';
export { CONVERSATION_SETTINGS_SECTION } from './02-conversation-settings.js';
export { CHAT_PREFERENCES_SECTION } from './03-chat-preferences.js';

/** Chat's sections, in reading order. */
export const CHAT_MANUAL_SECTIONS: readonly ManualSection[] = [
  CHAT_SECTION,
  CONVERSATION_SETTINGS_SECTION,
  CHAT_PREFERENCES_SECTION,
];

/**
 * Chat keys no tutorial explains, because no screen uses them. ⚠ When one of
 * them gets a screen, it moves into a tutorial.
 */
export const CHAT_MANUAL_UNDOCUMENTED: readonly ManualUndocumented[] = [
  {
    key: CHAT_FEATURE.moderate,
    reason:
      "Deleting somebody else's message has no control on any screen yet: a message shows Delete to its author only. The API allows it to holders.",
  },
  {
    key: CHAT_FEATURE.manageAll,
    reason:
      'Administering a group without being in it has no screen: the conversation settings page reads the conversation, which refuses a non-participant. It widens who the API lets act, nothing more.',
  },
];
