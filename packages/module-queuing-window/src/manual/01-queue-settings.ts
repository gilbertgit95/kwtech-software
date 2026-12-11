import { type ManualSection, md } from '@kwtech/module-kit';
import { QUEUE_FEATURE } from '../feature-keys.js';

/**
 * Queue settings: lines, windows, who sits where, and what the TVs show and say
 * (`components/settings-sections.tsx`).
 *
 * FIRST in the chapter, though people meet the console first: it is where a
 * queue is set up, and the pictures run in book order in one session, so the
 * line and window added here are the ones the console's picture shows.
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const QUEUE_SETTINGS_SECTION: ManualSection = {
  id: 'queue-settings',
  title: 'Queue settings',
  summary: 'Setting the queue up: its lines and windows, who works each window, and what the displays show and say.',
  tutorials: [
    {
      id: 'add-a-line',
      title: 'Add a line',
      features: [QUEUE_FEATURE.manageWindows],
      screenshots: [
        {
          id: 'lines',
          alt: 'Queue settings with one line, C for Cashier, and the form for a new line.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Queue' } },
            { click: { role: 'button', name: 'Queue settings' } },
            { fill: { role: 'textbox', name: 'Prefix' }, value: 'C' },
            { fill: { role: 'textbox', name: 'New line' }, value: 'Cashier' },
            { click: { role: 'button', name: 'Add line' } },
            { waitFor: { role: 'textbox', name: 'Name' } },
          ],
        },
      ],
      body: md`
        A **line** is one numbered sequence with its own letter: C for Cashier, E for Enrollment. The
        numbers on the paper slips you hand out belong to a line. Most shops need only one.

        1. Open **Queue** on the Apps page and choose **Queue settings**.
        2. Under **Lines**, type a **Prefix** (up to three letters) and the line's name under **New line**.
        3. Choose **Add line**.

        ![The Lines part of Queue settings](shot:lines)

        Each line then shows its **Name**, the numbers it runs **From** and **To**, and how many
        **Digits** a number is printed with (3 makes 7 read as C-007). Change them and choose **Save**.
        After **To**, numbering starts again from **From**.

        **Common questions**

        - *Can I change a line's prefix?* No. It is printed on every slip already handed out. Archive the
          line and add a new one instead.
        - *What does Archive do?* The line stops being called and disappears from the console and the
          displays. **Unarchive** brings it back.
      `,
    },
    {
      id: 'set-the-next-number',
      title: 'Set the next number',
      features: [QUEUE_FEATURE.manageWindows],
      body: md`
        The slips and the queue sometimes drift apart: a new roll starts at 150, or a slip is torn and
        thrown away. While queuing is running, each line in **Queue settings** has
        **Set the next number Call next calls**.

        1. Type the number the next customer is holding.
        2. Choose **Set**.

        **Call next** then carries on from that number. Numbers already called in this round are still
        skipped, so nobody is called twice.
      `,
    },
    {
      id: 'add-a-window',
      title: 'Add a window',
      features: [QUEUE_FEATURE.manageWindows],
      screenshots: [
        {
          id: 'windows',
          alt: 'Queue settings with Window 1 added.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Queue' } },
            { click: { role: 'button', name: 'Queue settings' } },
            { fill: { role: 'textbox', name: 'New window' }, value: 'Window 1' },
            { click: { role: 'button', name: 'Add window' } },
            { waitFor: { role: 'textbox', name: 'Window name' } },
          ],
        },
      ],
      body: md`
        A **window** is a counter, desk or booth that staff call numbers to.

        1. In **Queue settings**, under **Windows**, type the name under **New window**: "Window 1",
           "Cashier 2".
        2. Choose **Add window**.

        ![Queue settings with a window](shot:windows)

        - To rename a window, change its name and choose **Rename**.
        - With more than one line, tick under **Calls from:** the lines this window calls, then choose
          **Save lines**. None ticked means every line.
        - **Archive** takes a window out of use and frees whoever was assigned to it.

        The displays read the window's name aloud, so name it the way you want customers to hear it.
      `,
    },
    {
      id: 'assign-windows',
      title: 'Assign people to windows',
      features: [QUEUE_FEATURE.assignWindows, QUEUE_FEATURE.manageWindows],
      body: md`
        Somebody can only call numbers at a window they are assigned to.

        1. In **Queue settings**, find the window under **Assignments**.
        2. Choose the person in **Assign…**, then choose **Assign**.
        3. Someone already there? The app asks first: choose **Replace** to move them off.

        **Free** empties a window. A person shown as **can no longer serve here** keeps the seat but has
        lost the right to call numbers: assign somebody else.

        Assignments are kept when queuing stops, so the next day opens with the same people at the same
        windows. Only people whose role lets them serve at a window are offered.

        Beside a person you may see **shown as "…"**: the nickname they show on the displays. If a
        nickname is not suitable, **clear** removes it.

        **Common questions**

        - *The list of people is empty.* Nobody in this workspace can serve yet. Give somebody a role with
          "Serve at a window".
      `,
    },
    {
      id: 'show-nicknames',
      title: 'Show staff names on the displays',
      features: [QUEUE_FEATURE.start],
      body: md`
        Under **Public displays**, tick **Show staff nicknames beside the numbers** to show, on every
        display, who is at each window. The change reaches every display at once.

        Only a nickname a person set for themselves is shown. Somebody without one appears with no name,
        never with their account name. See [your nickname](/manual/queue/queue-console#your-nickname).
      `,
    },
    {
      id: 'announcements',
      title: 'Choose how calls are read aloud',
      features: [QUEUE_FEATURE.start],
      screenshots: [
        {
          id: 'voice',
          alt: 'The Announcements settings: the voice, pitch, speed, volume and repeat choices.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Queue' } },
            { click: { role: 'button', name: 'Queue settings' } },
            { hover: { role: 'button', name: 'Play a sample' } },
          ],
        },
      ],
      body: md`
        After the chime, every display reads the call aloud: "Number C-042, please proceed to Window 3."
        The number is read digit by digit.

        1. In **Queue settings**, go to **Announcements**.
        2. Tick or untick **Read each call aloud**. Off, a display only chimes.
        3. Choose the **Voice**, **Pitch**, **Speed** and **Volume**, and whether to
           **Read each call** **Once** or **Twice**.
        4. Choose **Play a sample** to hear it.

        ![The Announcements settings](shot:voice)

        Each choice saves at once and reaches every display. The sample plays on your computer; each TV
        uses the closest voice it has, so it may sound a little different there.
      `,
    },
  ],
};
