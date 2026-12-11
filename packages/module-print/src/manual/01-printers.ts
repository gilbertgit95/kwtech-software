import { type ManualSection, md } from '@kwtech/module-kit';
import { PRINT_FEATURE } from '../feature-keys.js';

/**
 * The Printers app (#311), told from the shop's side: the computer the
 * printers are plugged into runs the print agent, which is paired once with a
 * code, and from then on the workspace prints on its printers from anywhere.
 *
 * ⚠ A SECTION, NOT A CHAPTER: the app appends it to the Print Studio chapter
 * (`STUDIO_MANUAL`), which is what prints through it, so its links point at
 * `/manual/print-studio/printers`. A chapter of its own could not be called
 * `print` anyway: that is the manual's printable page (`MANUAL_RESERVED_IDS`).
 *
 * Words are quoted as `print-app.tsx` and `components/*` print them; the
 * Printers menu is `web-ui`'s `PrinterMenu`.
 */
export const PRINT_PRINTERS_SECTION: ManualSection = {
  id: 'printers',
  title: 'Printers',
  summary:
    'Pairing the computer your printers are plugged into, the printers it reports, test prints, and printing on them.',
  tutorials: [
    {
      id: 'see-the-printers',
      title: 'See the printers',
      features: [PRINT_FEATURE.read],
      screenshots: [
        {
          id: 'empty',
          alt: 'The Printers app before any computer is paired, with the three steps to set one up.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Printers' } }],
        },
      ],
      body: md`
        The app does not reach a printer by itself. A **computer** in the shop that the printers are plugged
        into (or that sees them on the network) runs a small program, the **print agent**, which passes the
        app's print jobs on. Once that computer is paired with the workspace, anybody allowed can print on
        its printers, from any device.

        Open the workspace's **Apps** page and choose **Printers**. The line at the top says how things
        stand, such as how many computers are online and how many printers are ready. Each paired computer
        has a card:

        - **Online** or **Offline**, and when it was last seen, in the **workspace's time zone**.
        - Its printers, with their driver, and **Documents** or the kind of receipt printer each is.
          **Details** lists the paper types and qualities the printer reported.

        ![Printers before any computer is paired](shot:empty)

        The list reads itself again every little while; **Refresh** reads it now.

        **Common questions**

        - *A computer says **Offline**.* The print agent is not running on it. Start it on that computer
          (see [Set up a computer](#set-up-a-computer)).
        - *A printer is missing.* Install it on that computer first, so it prints its own test page there.
          It then appears here within a minute.
      `,
    },
    {
      id: 'set-up-a-computer',
      title: 'Set up a computer to print',
      features: [],
      body: md`
        Do this once, at the computer the printers are connected to. It takes about ten minutes. Choose
        **Setup guide** in Printers for the same steps, with the settings to copy.

        1. **Check the computer.** Windows 10 or 11, or Linux, that stays on while you print, with Node.js 22
           or newer. Each printer is installed on it first and prints its own test page (on Linux, in its
           printer settings, CUPS).
        2. **Put the print agent on it.** Whoever looks after the app gives you its folder. Put it somewhere
           it will stay, such as \`C:\\kwtech-print-agent\` on Windows.
        3. **Tell it where the server is.** In that folder, make a text file named \`.env.local\` with the two
           lines the guide shows, and choose **Copy the settings** to copy them.
        4. **Pair it with this workspace**: see [Pair a computer](#pair-a-computer).
        5. **Start it, and leave it running.** Run the start command the guide shows, in PowerShell (on
           Linux, a terminal) in the agent's folder. It says "Connected", and within a minute its printers
           appear in Printers. Printing works only while it runs, so keep that window open, or have the
           computer start it when it is turned on.
        6. **Check each printer** with a [test print](#test-a-printer).

        Anybody who can see Printers can open the guide: the person at the computer is often not the person
        who may pair it.
      `,
    },
    {
      id: 'pair-a-computer',
      title: 'Pair a computer',
      features: [PRINT_FEATURE.manageAgents],
      screenshots: [
        {
          id: 'dialog',
          alt: 'The Add a computer window, asking for a name for the computer.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Printers' } }, { click: { role: 'button', name: 'Add a computer' } }],
          clip: { css: 'dialog[open]' },
        },
      ],
      body: md`
        1. In Printers, choose **Add a computer**.
        2. Type **A name for this computer**, named for where it is, such as "Front desk PC". People see it
           when they choose a printer.
        3. Choose **Get a code**. A one-time code is shown, with the command that uses it.
        4. At that computer, in the agent's folder, run the pair command with the code (**Copy the command**
           copies it whole).
        5. The window shows **Waiting for the computer…**, then **Paired**. Choose **Done**, and start the
           agent on the computer.

        ![Adding a computer](shot:dialog)

        The code works once, for a short time, and is shown only this once. Lost it? Close the window and
        get a new one.

        Your plan sets how many computers can be paired to one workspace at a time. Revoked ones do not
        count.
      `,
    },
    {
      id: 'test-a-printer',
      title: 'Test a printer',
      features: [PRINT_FEATURE.send],
      body: md`
        A test print proves the printer prints at the exact size, which photos and IDs need.

        1. On the printer's row, choose **Test print**.
        2. Choose the **Paper in the tray**, then **Print the ruler page**.
        3. Measure the lines on the page.

        Lines that are short or long mean the printer resized the page. On that computer, open the printer's
        printing preferences (on Linux, its settings in CUPS), set its paper to the one loaded, and turn off
        any "reduce/enlarge" or "fit to page". A receipt printer gets **Test receipt** instead.

        **The button is greyed out?** Its computer is offline, or the printer is not ready. Hold the pointer
        over the button to see why.
      `,
    },
    {
      id: 'print-from-the-studio',
      title: 'Print on a workspace printer',
      features: [PRINT_FEATURE.send],
      body: md`
        In the [print studio](/manual/print-studio/print), beside **Print**, the **Printers** button lists the
        workspace's printers by computer. It shows only when at least one printer is ready.

        1. Choose **Printers**, then the printer.
        2. Choose the printer's settings for this one print, such as the paper type and quality. Load that
           paper first: the printer cannot tell what is in its tray.
        3. Choose **Print**.

        The page is sent to that computer and printed at actual size. The file is passed on and never kept.
        A printer marked "cannot print now" is on a computer that is offline.
      `,
    },
    {
      id: 'receipt-printers',
      title: 'Set up a receipt printer',
      features: [PRINT_FEATURE.manageAgents],
      body: md`
        1. On the printer's row, choose **Use for receipts…**.
        2. Give it a **Name for its place**, such as "Counter 1" or "Kitchen": what a cashier picks it by.
        3. Choose its paper width, and tick what it can do: **It cuts the paper**, **A cash drawer is plugged
           into it**, **It prints QR codes**.
        4. Choose **Use for receipts**.

        The first receipt printer becomes where receipts go by default. With more than one, choose under
        **Receipts print on**, or **No default: each device chooses**. **Receipt settings** changes a receipt
        printer later, and **Use for documents instead** turns it back into an ordinary printer.
      `,
    },
    {
      id: 'revoke-a-computer',
      title: 'Revoke a computer',
      features: [PRINT_FEATURE.manageAgents],
      body: md`
        A computer replaced, sold or no longer in the shop should stop printing for the workspace.

        1. On its card, choose **Revoke**.
        2. Confirm with **Revoke**.

        It stops printing for this workspace at once. To use it again, pair it again with a new code.
      `,
    },
  ],
};
