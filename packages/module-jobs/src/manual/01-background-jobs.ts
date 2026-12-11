import { type ManualSection, md } from '@kwtech/module-kit';
import { JOBS_FEATURE } from '../feature-keys.js';

/**
 * Administration → Background jobs: the runner's one page, `/admin/processes`
 * (#311). Seeing how each process stands, pausing, running now, and the
 * schedule.
 *
 * ⚠ NOT PICTURED. The page is app level and the screenshots are taken as the
 * demo organization's owner, who is not a super admin and would be refused.
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`pages/jobs-page.tsx`, `components/process-detail.tsx`,
 * `components/schedule-form.tsx`, the chips in `view/jobs-view.ts`); change
 * both together.
 */
export const JOBS_BACKGROUND_JOBS_SECTION: ManualSection = {
  id: 'background-jobs',
  title: 'Background jobs',
  summary:
    'The work the app does on a schedule — reminders, the daily backup — and how to pause, run or reschedule it.',
  tutorials: [
    {
      id: 'see-the-processes',
      title: 'See how each process stands',
      features: [JOBS_FEATURE.read],
      body: md`
        Some work happens on its own, on a schedule: a task’s reminder on its due day, billing reminders,
        the nightly clean-up, the daily backup. Each is a **process**, and this page is for whoever looks
        after the app, usually a super admin.

        1. Open **Processes** in the side bar, under **Administration**. The page is **Background
           processes**.
        2. The tiles at the top count the **Processes**, those **Queued or running**, **Paused** and
           **Failing**.
        3. The list groups the processes by the part of the app they belong to. Each shows how it stands:
           - **On schedule**: waiting for its time to come round.
           - **Queued** or **Running**: a run is waiting its turn, or under way.
           - **Paused**: somebody paused it; the reason is shown.
           - **Failing**: its last run failed, with the error.
           - **Not synced**: it cannot run until the server’s reference data is synced.
        4. Choose a process to open its details: its **Schedule**, the **Next check**, the **Last run**,
           and its **History** of runs and of what admins did to it, newest first.

        A run shows only counts (how many reminders were sent, how many were too late), never whose.
        The page refreshes itself every few seconds; **Refresh** reads it now.

        ⚠ **A process is one thing for the whole app.** Pausing or rescheduling it changes it for every
        organization at once.
      `,
    },
    {
      id: 'pause-and-resume',
      title: 'Pause or resume a process',
      features: [JOBS_FEATURE.pause],
      body: md`
        1. Open the process and choose **Pause**.
        2. Under **Why**, say why: whoever looks next reads it. Confirm with **Pause**.

        It stops for every organization until somebody resumes it. A run already under way finishes;
        nothing more is queued. What it would have done meanwhile (a reminder, say) is missed.

        To start it again, choose **Resume**, then **Resume**. Anything long past its time is skipped
        and counted, not sent late, so resuming never sends a pile of old reminders.
      `,
    },
    {
      id: 'run-now',
      title: 'Run a process now',
      features: [JOBS_FEATURE.run],
      body: md`
        1. Open the process and choose **Run now**, then **Run now** again to confirm.

        The run joins the queue and starts when a slot is free. It does what the next scheduled run would
        have done, sooner; it never does anything twice.

        **Run now** is off while the process is paused (*Resume it before running it.*) and while a run
        is already queued or under way.
      `,
    },
    {
      id: 'change-the-schedule',
      title: 'Change when a process runs',
      features: [JOBS_FEATURE.schedule],
      body: md`
        1. Open the process. Under **Schedule**, choose how it runs:
           - **Every so many minutes**: type the minutes under **Every … minutes**.
           - **At set times of day**: set the times under **At these times** (**Add a time** for more) and
             tick the days under **On these days**.
        2. Choose **Save schedule**. **Saved.** confirms it.

        Each process has limits on how often it may run, and the form says so if you go past them. A time
        of day is **each workspace’s own**: a reminder at 8:00 reaches every workspace at 8:00 in its time
        zone. The daily backup is the exception: it follows the server’s backup time zone.

        **Reset to default** (then confirm) returns the process to its own schedule, shown under the form
        as **The module’s default**.
      `,
    },
  ],
};
