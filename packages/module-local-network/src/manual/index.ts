import type { ManualSection, ManualUndocumented } from '@kwtech/module-kit';
import { LOCAL_NETWORK_SECTION } from './01-local-network.js';

/**
 * `@kwtech/module-local-network/manual` — the Local network section of the
 * user manual's Administration chapter (#302, #311).
 *
 * ⚠ MAY IMPORT ONLY `@kwtech/module-kit` and this module's own pure files
 * (the feature keys). Never `/react` or `/server`: the manual is read by the
 * web app's server pages, and prose has no business pulling a framework in.
 *
 * Exported whether or not the page is switched on: the KEY is composed either
 * way (see `enabled.ts`), so the manual must still name it, and the section
 * itself says the page exists only on a shop's own server.
 */
export * from './01-local-network.js';

/** The sections the app places in its Administration chapter. */
export const LOCAL_NETWORK_MANUAL_SECTIONS: readonly ManualSection[] = [LOCAL_NETWORK_SECTION];

/** Empty: the one key is the page, and the section explains it. */
export const LOCAL_NETWORK_MANUAL_UNDOCUMENTED: readonly ManualUndocumented[] = [];
