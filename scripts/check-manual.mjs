#!/usr/bin/env node
/**
 * `pnpm check:manual` (#312): a PR that changes a module's screens changes its
 * user manual too, or says in its description why not.
 *
 * The manual's coverage check (`next build`, #307) already fails on a feature
 * added or removed without its tutorial. What it cannot see is a screen that
 * CHANGED: a button renamed, a field added, a tab moved. The text and the
 * pictures then describe a screen that no longer exists, and nobody notices
 * until a shop follows the steps. This check catches that at the PR.
 *
 * ## The rule
 *
 * A PR that changes `packages/module-<x>/src/react/**` also changes that
 * module's manual: `packages/module-<x>/src/manual/**`, or its pictures
 * under `apps/web-app/public/manual-images/**`. A module whose chapter the
 * app writes for it (it has no `src/manual/`; the Apps page is in Getting
 * started) passes by a change to `apps/web-app/src/manual/**`. Only the module
 * that changed is asked for, never the whole manual.
 *
 * ## The way out, like `changeset --empty`
 *
 * A line in the PR's description: `Manual: none — <reason>` ("styling only",
 * "a fix the steps do not mention"). The reason must not be empty: a bare
 * opt-out would become the habit, and the check would mean nothing.
 *
 * `node scripts/check-manual.mjs [<base branch> [<PR description>]]`: CI
 * passes both (.github/workflows/user-manual.yml). Locally, `pnpm
 * check:manual` compares with origin/main and reads no description.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** `Manual: none — reason`, `Manual: none - reason` or `Manual: none: reason`, on a line of its own. */
const OPT_OUT = /^\s*manual:\s*none\s*(?:—|–|-|:)\s*(\S.*)$/im;

/** Exported for the test: which modules changed screens without their manual. */
export function modulesMissingTheirManual(changed, hasOwnManual) {
  const touched = (prefix) => changed.some((file) => file.startsWith(prefix));
  const reactChanged = new Set();
  for (const file of changed) {
    const match = /^packages\/(module-[a-z0-9-]+)\/src\/react\//.exec(file);
    if (match?.[1] && match[1] !== 'module-kit') reactChanged.add(match[1]);
  }
  const missing = [];
  for (const dir of [...reactChanged].sort()) {
    const manualDir = hasOwnManual(dir) ? `packages/${dir}/src/manual/` : 'apps/web-app/src/manual/';
    if (touched(manualDir) || touched('apps/web-app/public/manual-images/')) continue;
    missing.push({ module: dir, manualDir });
  }
  return missing;
}

/** Exported for the test: the reason the description gives, or null. */
export function optOutReason(body) {
  const reason = OPT_OUT.exec(body ?? '')?.[1]?.trim();
  return reason ? reason : null;
}

function changedFiles(base) {
  const out = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { encoding: 'utf8' });
  return out.split('\n').filter(Boolean);
}

function main() {
  const [, , baseBranch, body] = process.argv;
  const base = `origin/${baseBranch || 'main'}`;
  const missing = modulesMissingTheirManual(changedFiles(base), (dir) =>
    existsSync(join('packages', dir, 'src', 'manual')),
  );
  if (missing.length === 0) {
    console.log('✓ every module whose screens changed has its manual changed too');
    return;
  }
  const reason = optOutReason(body);
  if (reason) {
    console.log(`✓ the description says the manual needs no change: "${reason}"`);
    return;
  }
  console.error('These screens changed, but their user manual did not:');
  for (const { module, manualDir } of missing) console.error(`  - ${module}: update ${manualDir}`);
  console.error(
    '\nUpdate the steps and labels that changed, and refresh the pictures with\n' +
      '`pnpm manual:screenshots <chapter>/<section>` (apps/web-app/e2e/README.md).\n' +
      'If nothing a person reads or sees changed, add a line to the PR description:\n' +
      '  Manual: none — <why, for example "styling only">',
  );
  process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
