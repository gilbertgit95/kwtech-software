import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { ManualLocator, ManualScreenshotJob, ManualScreenshotStep } from '@kwtech/module-kit';
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test';
import { expect, test } from '../cdp';

/**
 * `pnpm manual:screenshots [<chapter>[/<section>[/<tutorial>]]]`: takes the
 * user manual's screenshots (#310). Not a test: it runs only through that
 * script (`MANUAL_SCREENSHOTS=1`), and is skipped in the e2e suite.
 *
 * It reads what to take from the running app (`/api/manual/screenshots`),
 * signs in as the E2E Manual demo shop's owner (`e2e:manual setup`), and
 * saves each picture under `public/manual-images`.
 *
 * ## Stable pictures
 *
 * A screen that did not change must give the same picture, or every refresh
 * would rewrite every file. Fixed: the window (1280 × 800, or 390 × 844 for a
 * phone), the light theme and the default palette, the clock (a Monday morning
 * in the workspace's zone), the language, no animations, no caret, web fonts
 * loaded before the picture.
 */

/** How long one step waits for what it looks for. */
const STEP_TIMEOUT_MS = 10_000;

const RUN = process.env.MANUAL_SCREENSHOTS === '1';
const ONLY = process.env.MANUAL_ONLY || undefined;

/** The clock every page sees: a weekday morning, the same on every run. */
const FIXED_NOW = new Date('2026-03-02T09:30:00+08:00');
const TIME_ZONE = 'Asia/Manila';

const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  },
} as const;

interface ManualFixture {
  organizationId: string;
  workspaceId: string;
  owner: { email: string; password: string };
}

const FIXTURE_FILE = resolve(__dirname, '.fixture.json');
const PUBLIC_DIR = resolve(__dirname, '../../public');

test.skip(!RUN, 'Takes the manual’s screenshots; run it with pnpm manual:screenshots.');

test('take the manual’s screenshots', async ({ browser, baseURL }) => {
  test.setTimeout(30 * 60_000);
  const response = await fetch(`${baseURL}/api/manual/screenshots`);
  expect(response.ok, 'the app answers /api/manual/screenshots: is it running?').toBe(true);
  const jobs = ((await response.json()) as ManualScreenshotJob[]).filter((job) => selected(job, ONLY));
  expect(jobs.length, `no screenshot is declared under "${ONLY ?? 'the whole manual'}"`).toBeGreaterThan(0);

  const fixture = jobs.some((job) => (job.as ?? 'owner') === 'owner') ? readFixture() : null;
  const contexts = new Map<string, BrowserContext>();
  const failures: string[] = [];
  try {
    for (const job of jobs) {
      const key = `${job.as ?? 'owner'}:${job.viewport ?? 'desktop'}`;
      let context = contexts.get(key);
      if (!context) {
        context = await openContext(browser, job, fixture);
        contexts.set(key, context);
      }
      const page = await context.newPage();
      // A step that finds nothing fails in seconds, not at the test's half hour.
      page.setDefaultTimeout(STEP_TIMEOUT_MS);
      try {
        await take(page, job, fixture);
        console.log(`✓ ${job.file}`);
      } catch (error) {
        // One wrong label must not cost every other picture: note it and go on.
        const reason = error instanceof Error ? (error.message.split('\n')[0] ?? error.message) : String(error);
        failures.push(`${job.file}: ${reason}`);
        console.log(`✗ ${job.file}`);
      } finally {
        await page.close();
      }
    }
  } finally {
    for (const context of contexts.values()) await context.close();
  }
  expect(failures, `pictures not taken:\n${failures.join('\n')}`).toEqual([]);
});

/** The same rule as `manualScreenshotSelected` in module-kit, which this file cannot import at run time. */
function selected(job: ManualScreenshotJob, only: string | undefined): boolean {
  if (!only) return true;
  const [chapter, section, tutorial] = only.split('/');
  return (
    (!chapter || job.chapter === chapter) &&
    (!section || job.section === section) &&
    (!tutorial || job.tutorial === tutorial)
  );
}

function readFixture(): ManualFixture {
  if (!existsSync(FIXTURE_FILE)) {
    throw new Error('No demo shop. Run pnpm --filter @kwtech/web-server e2e:manual setup first.');
  }
  return JSON.parse(readFileSync(FIXTURE_FILE, 'utf8')) as ManualFixture;
}

async function openContext(
  browser: Browser,
  job: ManualScreenshotJob,
  fixture: ManualFixture | null,
): Promise<BrowserContext> {
  const context = await browser.newContext({
    ...VIEWPORTS[job.viewport ?? 'desktop'],
    colorScheme: 'light',
    reducedMotion: 'reduce',
    locale: 'en-US',
    timezoneId: TIME_ZONE,
    ignoreHTTPSErrors: true,
  });
  // Light, and the default palette, whatever this browser chose before.
  await context.addInitScript(() => {
    localStorage.setItem('kwtech_theme', 'light');
    localStorage.removeItem('kwtech_palette');
  });
  if ((job.as ?? 'owner') === 'owner') {
    if (!fixture) throw new Error('No demo shop to sign in to.');
    const page = await context.newPage();
    await page.goto('/auth/signin');
    await page.getByLabel('Email or username').fill(fixture.owner.email);
    // Exact: the eye button beside the field is labelled "Show password".
    await page.getByLabel('Password', { exact: true }).fill(fixture.owner.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 30_000 });
    await page.close();
  }
  return context;
}

async function take(page: Page, job: ManualScreenshotJob, fixture: ManualFixture | null): Promise<void> {
  await page.clock.setFixedTime(FIXED_NOW);
  const path = job.path
    .replace(':organizationId', fixture?.organizationId ?? ':organizationId')
    .replace(':workspaceId', fixture?.workspaceId ?? ':workspaceId');
  await page.goto(path);
  await page.waitForLoadState('load');
  for (const step of job.steps ?? []) await run(page, step);
  await page.evaluate(() => document.fonts.ready);
  // Let the last re-render settle: data loads and lists fill after the load event.
  await page.waitForTimeout(800);

  const file = resolve(PUBLIC_DIR, job.file);
  mkdirSync(dirname(file), { recursive: true });
  const options = { path: file, animations: 'disabled', caret: 'hide', scale: 'css' } as const;
  if (job.clip) await find(page, job.clip).screenshot(options);
  else await page.screenshot(options);
}

async function run(page: Page, step: ManualScreenshotStep): Promise<void> {
  if ('click' in step) return find(page, step.click).click();
  if ('fill' in step) return find(page, step.fill).fill(step.value);
  if ('press' in step) return page.keyboard.press(step.press);
  if ('hover' in step) return find(page, step.hover).hover();
  return find(page, step.waitFor).waitFor();
}

/**
 * The first VISIBLE match: the Apps page keeps every opened app mounted and
 * hidden, so a plain first match could be another app's field of the same
 * name, and a click on it would wait for ever.
 */
function find(page: Page, locator: ManualLocator): Locator {
  return match(page, locator).filter({ visible: true }).first();
}

function match(page: Page, locator: ManualLocator): Locator {
  if ('role' in locator) {
    // The role name is the ARIA role, typed loosely in the chapter: Playwright checks it.
    return page.getByRole(locator.role as Parameters<Page['getByRole']>[0], { name: locator.name, exact: true });
  }
  if ('label' in locator) return page.getByLabel(locator.label, { exact: true });
  if ('text' in locator) return page.getByText(locator.text, { exact: true });
  return page.locator(locator.css);
}
