import { type ManualSection, md } from '@kwtech/module-kit';
import { QUEUE_FEATURE } from '../feature-keys.js';

/**
 * The queue console: starting and stopping, my window with Call next, my
 * nickname, and every window live (`pages/queue-console-page.tsx` and the
 * panels it renders).
 *
 * ⚠ No picture of a RUNNING queue: starting generates a new display code and QR
 * every time, so the picture would change on every refresh of the screenshots.
 * The console is pictured before queuing starts, with the window Queue settings
 * added. Nor of My window with a seat: assigning one means choosing from a
 * list, which a screenshot step cannot do.
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const QUEUE_CONSOLE_SECTION: ManualSection = {
  id: 'queue-console',
  title: 'Queue console',
  summary: 'The day at the counter: start queuing, call the next number, and see every window live.',
  tutorials: [
    {
      id: 'start-queuing',
      title: 'Start queuing',
      features: [QUEUE_FEATURE.start, QUEUE_FEATURE.read],
      screenshots: [
        {
          id: 'console',
          alt: 'The queue console before queuing starts: Start queuing, My window, and the Windows table.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Queue' } },
            { waitFor: { role: 'heading', name: 'Queuing has not started' } },
          ],
        },
      ],
      body: md`
        Nobody can call a number until queuing has started. Start it when you open.

        1. Open **Queue** on the Apps page.
        2. Under **Queuing has not started**, choose **Start queuing**.

        ![The queue console](shot:console)

        Tick **Continue numbering from the last session** first if the paper slips carry on from
        yesterday. Left unticked, every line starts again from its first number.

        Once it is running, the console shows **Queuing is running**, since when, and the
        **Display code** for the TVs (see [Queue display](/manual/queue/queue-display)).

        **Common questions**

        - *It says "Running since yesterday" in red.* Nothing stops queuing at closing time. Stop it,
          and start again when you open. "Today" and "yesterday" are the workspace's days, in its time
          zone.
        - *I cannot see Start queuing.* Somebody whose role allows it has to start it.
      `,
    },
    {
      id: 'take-a-window',
      title: 'Take a window',
      features: [QUEUE_FEATURE.assignWindows],
      body: md`
        **My window** shows the window you are assigned to. If it says **You are not assigned a window**:

        - If your role lets you assign windows, choose one in **Choose a window…** and choose
          **Take this window**. If someone is already there, the app asks before moving them off
          (**Take the window**).
        - Otherwise, ask whoever assigns windows here to give you one (see
          [Assign people to windows](/manual/queue/queue-settings#assign-windows)).

        **Leave this window** ends your shift at it. Anybody can leave their own window.
      `,
    },
    {
      id: 'call-the-next-number',
      title: 'Call the next number',
      features: [QUEUE_FEATURE.serve],
      body: md`
        With queuing running and a window assigned to you:

        1. Choose **Call next**. With several lines, there is a button per line: **Call next C**,
           **Call next E**. Or press **Space**.
        2. The number appears under **Now serving**, and every display chimes and shows it.
        3. When the customer is served, choose **Done**.

        Other buttons, for the number you are serving:

        - **Recall** calls the same number again, if nobody came up.
        - **No-show** marks that nobody came. Any window may call that number again later.

        **Call number…** calls one particular number, ahead or behind: type it and choose **Call**.
        Use it for the person who stepped out and came back.

        **Common questions**

        - *Call next skipped a number.* A number already called (for example with **Call number…**) is
          never called twice.
        - *The buttons are greyed out.* Queuing has not started, or your window calls no line that is in
          use.
        - *Space does nothing.* It does not work while you are typing in a box, or when your window calls
          from several lines and nobody is being served: choose the line's button instead.
      `,
    },
    {
      id: 'your-nickname',
      title: 'Choose the name the displays show',
      features: [QUEUE_FEATURE.read],
      body: md`
        Under **Shown on public displays as…**, type the name customers should see beside your numbers
        and choose **Save**. **Remove** takes it off.

        Without a nickname, no name appears on the displays: never your account name. Names only show
        if the workspace has turned **Show staff nicknames beside the numbers** on.
      `,
    },
    {
      id: 'see-every-window',
      title: 'See every window',
      features: [QUEUE_FEATURE.read],
      body: md`
        Under the controls, the console shows, live:

        - **Windows**: each window, who is **Assigned** (**Nobody** when empty, **(you)** for yours), and
          what it is **Now serving**.
        - **Recent calls**: the numbers called this session, with the window, **Called**, **Done** or
          **No-show**, and the time. Times are in the workspace's time zone.

        If the console says live updates are off, it refreshes only when you act. Reload the page to see
        other people's calls.
      `,
    },
    {
      id: 'stop-queuing',
      title: 'Stop queuing',
      features: [QUEUE_FEATURE.stop],
      body: md`
        At closing time:

        1. Choose **Stop queuing**.
        2. Confirm with **Stop queuing**.

        Every display goes dark and nobody can call a number until queuing starts again. Window
        assignments are kept. The next start gives a new display code, so each TV needs the new one.
      `,
    },
  ],
};
