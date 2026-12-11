#!/usr/bin/env node
/**
 * `pnpm manual:screenshots [<chapter>[/<section>[/<tutorial>]]]` (#310): takes
 * the user manual's screenshots, all of them or only those under the path
 * given, so a PR refreshes only the pictures of what it changed.
 *
 * Needs the app running (E2E_BASE_URL, default http://127.0.0.1:8081) with its
 * API, and the demo shop (`pnpm --filter @kwtech/web-server e2e:manual setup`).
 * On WSL, where Playwright's own Chromium cannot start, set E2E_CDP_URL to a
 * Windows Chrome started with --remote-debugging-port (apps/web-app/e2e/README.md).
 */
import { spawnSync } from 'node:child_process';

const only = process.argv[2] ?? '';
if (only && !/^[a-z0-9-]+(\/[a-z0-9-]+){0,2}$/.test(only)) {
  console.error(`"${only}" is not a chapter, chapter/section or chapter/section/tutorial id.`);
  process.exit(1);
}
const result = spawnSync(
  'pnpm',
  ['--filter', '@kwtech/web-app', 'exec', 'playwright', 'test', 'e2e/manual/screenshots.spec.ts', '--reporter=line'],
  { stdio: 'inherit', env: { ...process.env, MANUAL_SCREENSHOTS: '1', MANUAL_ONLY: only } },
);
process.exit(result.status ?? 1);
