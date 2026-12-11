import { existsSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { AUTH_MANUAL_SECTIONS, AUTH_MANUAL_UNDOCUMENTED } from '@kwtech/module-auth/manual';
import { BACKUP_MANUAL_SECTIONS, BACKUP_MANUAL_UNDOCUMENTED } from '@kwtech/module-backup/manual';
import { BOOKS_MANUAL } from '@kwtech/module-basic-bookkeeping/manual';
import { STOCK_MANUAL } from '@kwtech/module-basic-inventory/manual';
import { POS_MANUAL } from '@kwtech/module-basic-pos/manual';
import { BOOKING_MANUAL } from '@kwtech/module-booking/manual';
import { CHAT_MANUAL_SECTIONS, CHAT_MANUAL_UNDOCUMENTED } from '@kwtech/module-chat/manual';
import { CRM_MANUAL } from '@kwtech/module-crm/manual';
import { FILE_MANUAL } from '@kwtech/module-file-manager/manual';
import { JOBS_MANUAL_SECTIONS, JOBS_MANUAL_UNDOCUMENTED } from '@kwtech/module-jobs/manual';
import {
  checkManualCoverage,
  checkManualScreenshots,
  composeFeatures,
  composeManual,
  defineManualChapter,
  MANUAL_IMAGES_DIR,
  type ManualBook,
  type ManualChapter,
  manualCoverageMessage,
} from '@kwtech/module-kit';
import { LOCAL_NETWORK_MANUAL_SECTIONS, LOCAL_NETWORK_MANUAL_UNDOCUMENTED } from '@kwtech/module-local-network/manual';
import { NOTE_MANUAL } from '@kwtech/module-note/manual';
import { NOTIFICATION_MANUAL_SECTIONS, NOTIFICATION_MANUAL_UNDOCUMENTED } from '@kwtech/module-notification/manual';
import { PAYROLL_MANUAL } from '@kwtech/module-payroll/manual';
import { PERMISSIONS_MANUAL_SECTIONS, PERMISSIONS_MANUAL_UNDOCUMENTED } from '@kwtech/module-permissions/manual';
import {
  PLATFORM_BILLING_MANUAL_SECTIONS,
  PLATFORM_BILLING_MANUAL_UNDOCUMENTED,
} from '@kwtech/module-platform-billing/manual';
import { PRINT_MANUAL_SECTIONS, PRINT_MANUAL_UNDOCUMENTED } from '@kwtech/module-print/manual';
import { STUDIO_MANUAL } from '@kwtech/module-print-studio/manual';
import { QUEUE_MANUAL } from '@kwtech/module-queuing-window/manual';
import { TASK_MANUAL } from '@kwtech/module-task/manual';
import { GETTING_STARTED_CHAPTER } from '@/manual/getting-started';
import { WEB_MODULES } from '@/modules';

/**
 * The user manual (#302): every chapter, in book order, listed once.
 *
 * Part 1 (core) then Part 2 (sub-apps); `composeManual` groups them by part
 * and keeps the order given here inside each. A module's chapter comes from
 * its own `./manual` export and is added here with one line, as a module's
 * descriptor is added to `WEB_MODULES`.
 *
 * ⚠ SERVER ONLY: read by the manual's pages, never imported by a client
 * component, so the prose does not ride along in any browser bundle.
 */
const CHAPTERS: readonly ManualChapter[] = [
  GETTING_STARTED_CHAPTER,
  administrationChapter(),
  chatAndNotificationsChapter(),
  QUEUE_MANUAL,
  POS_MANUAL,
  STOCK_MANUAL,
  BOOKS_MANUAL,
  CRM_MANUAL,
  BOOKING_MANUAL,
  TASK_MANUAL,
  NOTE_MANUAL,
  FILE_MANUAL,
  PAYROLL_MANUAL,
  printStudioChapter(),
];

/**
 * Administration: the core modules' pages for running an organization and,
 * for platform staff, the whole app. No one module owns it, so each exports
 * its sections and the app decides their order here: the shop's own pages
 * first (organizations, members, roles, billing), then the platform's.
 *
 * ⚠ Its id is `administration`: sections link to `/manual/administration/…`.
 */
function administrationChapter(): ManualChapter {
  return defineManualChapter({
    id: 'administration',
    title: 'Administration',
    part: 'core',
    summary:
      'Running your organization and its workspaces: members, roles and billing. Then the pages the people who run the app use: every organization, plans, accounts, backups and background jobs.',
    sections: [
      ...PERMISSIONS_MANUAL_SECTIONS,
      ...PLATFORM_BILLING_MANUAL_SECTIONS,
      ...AUTH_MANUAL_SECTIONS,
      ...JOBS_MANUAL_SECTIONS,
      ...BACKUP_MANUAL_SECTIONS,
      ...LOCAL_NETWORK_MANUAL_SECTIONS,
    ],
    undocumented: [
      ...PERMISSIONS_MANUAL_UNDOCUMENTED,
      ...PLATFORM_BILLING_MANUAL_UNDOCUMENTED,
      ...AUTH_MANUAL_UNDOCUMENTED,
      ...JOBS_MANUAL_UNDOCUMENTED,
      ...BACKUP_MANUAL_UNDOCUMENTED,
      ...LOCAL_NETWORK_MANUAL_UNDOCUMENTED,
    ],
  });
}

/** Chat and notifications: the two header tools, from two core modules. */
function chatAndNotificationsChapter(): ManualChapter {
  return defineManualChapter({
    id: 'chat-and-notifications',
    title: 'Chat and notifications',
    part: 'core',
    summary: 'Talking with the people you work with, and the bell that tells you when something needs you.',
    sections: [...CHAT_MANUAL_SECTIONS, ...NOTIFICATION_MANUAL_SECTIONS],
    undocumented: [...CHAT_MANUAL_UNDOCUMENTED, ...NOTIFICATION_MANUAL_UNDOCUMENTED],
  });
}

/**
 * Print studio, with module-print's Printers section after the studio's own:
 * the printers are how the studio's pages reach paper. Composed here because
 * modules never import each other.
 */
function printStudioChapter(): ManualChapter {
  return defineManualChapter({
    ...STUDIO_MANUAL,
    sections: [...STUDIO_MANUAL.sections, ...PRINT_MANUAL_SECTIONS],
    undocumented: [...(STUDIO_MANUAL.undocumented ?? []), ...PRINT_MANUAL_UNDOCUMENTED],
  });
}

/**
 * Modules whose chapter is not written yet (module key → why), so their
 * features are not reported as missing. Empty since #311: every feature is
 * explained. A NEW module may sit here for the PR that adds it, with the
 * issue its chapter is written under, and comes off when that lands.
 *
 * Not a way to skip writing: a key that needs no tutorial is listed in its
 * chapter's `undocumented`, with its reason, where the next writer sees it.
 */
const PENDING: Readonly<Record<string, string>> = {};

/**
 * The composed book, checked against every feature the app declares.
 *
 * Throws, naming each fix, when a declared feature has no tutorial or a
 * tutorial names a key that is gone: the manual's pages then fail to render
 * and `next build` fails with them, so a feature added, renamed or removed
 * without its manual section does not ship (#302, "easy to update").
 */
export const MANUAL: ManualBook = checked(composeManual(CHAPTERS));

function checked(book: ManualBook): ManualBook {
  const message = manualCoverageMessage(checkManualCoverage(book, composeFeatures(WEB_MODULES), PENDING));
  if (message) throw new Error(message);
  /*
   * `MANUAL_SCREENSHOTS_PENDING=1` skips it for the one build the screenshots
   * are TAKEN from (`pnpm manual:screenshots` needs a running app, and the app
   * would not build without them). Never set in CI.
   */
  if (process.env.NEXT_PHASE === 'phase-production-build' && process.env.MANUAL_SCREENSHOTS_PENDING !== '1') {
    checkScreenshots(book);
  }
  return book;
}

/**
 * Every declared screenshot has its file, and no file is left over (#310):
 * checked when `next build` runs, so CI refuses a tutorial whose pictures were
 * never taken, or pictures of one that was removed.
 *
 * At build only, from `apps/web-app` (the build's working directory). Not on
 * every request: the files do not change while the app runs, and a running
 * install (the Docker image keeps `public/` beside `server.js`) must not stop
 * serving the manual over a picture.
 */
function checkScreenshots(book: ManualBook): void {
  const publicDir = join(process.cwd(), 'public');
  const { missing, orphaned } = checkManualScreenshots(book, pngsUnder(publicDir, join(publicDir, MANUAL_IMAGES_DIR)));
  if (missing.length === 0 && orphaned.length === 0) return;
  throw new Error(
    [
      'The user manual’s screenshots are out of step with its chapters (#310).',
      ...missing.map((file) => `- missing public/${file}: run pnpm manual:screenshots for its tutorial.`),
      ...orphaned.map((file) => `- public/${file} belongs to no tutorial: delete it.`),
    ].join('\n'),
  );
}

/** The `.png`s under `dir`, relative to `root`, with forward slashes. */
function pngsUnder(root: string, dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((entry) => entry.endsWith('.png'))
    .map((entry) => relative(root, join(dir, entry)).split(sep).join('/'));
}
