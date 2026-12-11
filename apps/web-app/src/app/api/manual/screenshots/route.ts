import { manualScreenshotJobs } from '@kwtech/module-kit';
import { MANUAL } from '@/manual';

/**
 * Every screenshot the manual declares, with its page, steps and file (#310):
 * what `pnpm manual:screenshots` takes. Read from the running app so the
 * Playwright script never imports the chapters (and through them every
 * module's React code) itself.
 *
 * Public, like the manual: it is the manual's own metadata, nothing more.
 */
export function GET(): Response {
  return Response.json(manualScreenshotJobs(MANUAL));
}
