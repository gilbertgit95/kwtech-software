import { type Browser, test as base, chromium } from '@playwright/test';

/**
 * `test`, with the browser optionally taken over CDP.
 *
 * With `E2E_CDP_URL` set, the tests drive a Chrome somebody already started
 * (`--remote-debugging-port=9333`): on WSL Playwright's own Chromium cannot
 * start, and a Windows Chrome can (e2e/README.md). Unset, Playwright launches
 * its own, as everywhere else. The billing suite does the same in its own
 * fixtures, with its signed-in people on top.
 */
export const test = base.extend<object, { browser: Browser }>({
  browser: [
    async ({ playwright }, use) => {
      const cdp = process.env.E2E_CDP_URL;
      const browser = cdp ? await chromium.connectOverCDP(cdp) : await playwright.chromium.launch();
      await use(browser);
      // Over CDP this disconnects and leaves that Chrome running: it is not ours to stop.
      await browser.close();
    },
    { scope: 'worker' },
  ],
});

export { expect } from '@playwright/test';
