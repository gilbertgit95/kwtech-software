import { type ManualSection, md } from '@kwtech/module-kit';
import { QUEUE_FEATURE } from '../feature-keys.js';

/**
 * The public display: the TV in the waiting room (`pages/queue-display-page.tsx`).
 *
 * ⚠ No picture. The display's address carries the organization's and
 * workspace's KEYS (typed on a TV remote), and a screenshot's path knows only
 * their ids; and the board needs a running session's code, new on every run.
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const QUEUE_DISPLAY_SECTION: ManualSection = {
  id: 'queue-display',
  title: 'Queue display',
  summary: 'The board on the waiting-room TV: connecting it, and what it shows.',
  tutorials: [
    {
      id: 'connect-a-display',
      title: 'Connect a TV',
      features: [QUEUE_FEATURE.start],
      body: md`
        Any screen with a web browser can be a display: a smart TV, a computer on a big screen, a tablet.
        It needs no account. The **Display code** shown on the queue console while queuing is running
        lets it in.

        On the queue console, under **Queuing is running**, either:

        - scan the QR code with the TV or a phone, or
        - choose **Copy link** and open the link on the TV, or
        - choose **Open display** to open it in a new tab on this computer.

        Or open the display page on the TV, and under **Connect this display** type the code and choose
        **Open**.

        Then, on the TV, choose **Start display** once. That lets the screen play the call chime, read
        numbers aloud and stay awake: browsers allow none of them without a press.

        The console shows how many displays are connected, for example "2 of 5 displays connected".

        **Common questions**

        - *Should I print the code?* No. It changes every time queuing starts.
        - *The console says "Too many wrong codes".* The code no longer opens a display. Stop and start
          queuing again to get a new one.
        - *The TV went back to "Connect this display".* Queuing was stopped. Type the new code once it
          has started again.
      `,
    },
    {
      id: 'on-the-display',
      title: 'What the display shows',
      features: [],
      body: md`
        The board shows **Now serving** for each window and the **Recent calls**, with the workspace's
        name and the time, in the workspace's time zone. Each new call chimes and, if
        [announcements](/manual/queue/queue-settings#announcements) are on, is read aloud.

        At the bottom of the screen:

        - **Sound is off — press to turn it on**: the TV cannot play sound yet. Press it.
        - **All lines**: choose which lines this screen shows, under **Show on this screen**. Nothing
          ticked shows every line. The choice is kept on that TV, so two TVs can show different lines.

        The badge at the top says **Live** while the board is up to date. **Reconnecting** means the TV
        lost its connection and the board may be out of date; it keeps trying by itself.

        The sun or moon button at the top changes the display's colours. It is kept on that TV and does
        not change the app for anybody else.
      `,
    },
  ],
};
