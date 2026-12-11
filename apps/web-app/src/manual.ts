import { existsSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import {
  checkManualCoverage,
  checkManualScreenshots,
  composeFeatures,
  composeManual,
  MANUAL_IMAGES_DIR,
  type ManualBook,
  type ManualChapter,
  manualCoverageMessage,
} from '@kwtech/module-kit';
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
const CHAPTERS: readonly ManualChapter[] = [GETTING_STARTED_CHAPTER];

/**
 * Modules whose chapter is not written yet (module key → why), so their
 * features are not reported as missing. Each comes off this list as its
 * chapter lands (#311); when it is empty, every feature is explained.
 *
 * Not a way to skip writing: a key that needs no tutorial is listed in its
 * chapter's `undocumented`, with its reason, where the next writer sees it.
 */
const PENDING: Readonly<Record<string, string>> = {
  auth: 'Administration: other people’s accounts (#311)',
  permissions: 'Administration (#311)',
  'platform-billing': 'Administration: billing (#311)',
  platform_billing: 'Administration: billing (#311)',
  backup: 'Administration: backups (#311)',
  jobs: 'Administration: background jobs (#311)',
  local_network: 'Administration: local network (#311)',
  print: 'Administration and Print studio (#311)',
  chat: 'Chat and notifications (#311)',
  notification: 'Chat and notifications (#311)',
  queue: 'Queue (#311)',
  task: 'Tasks (#311)',
  note: 'Notes (#311)',
  crm: 'CRM (#311)',
  file: 'Files (#311)',
  booking: 'Booking (#311)',
  pos: 'POS (#311)',
  books: 'Books (#311)',
  stock: 'Stock (#311)',
  payroll: 'Payroll (#311)',
  studio: 'Print studio (#311)',
};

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
