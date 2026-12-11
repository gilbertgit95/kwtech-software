import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKING_FEATURE } from '../feature-keys.js';

/**
 * Booking → Resources: who or what gets booked, their weekly hours, and
 * closed days (#311).
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`components/resources-section.tsx`, `view/day.ts`); change both together.
 *
 * ⚠ Opening hours are the WORKSPACE's time, and the text says so, as the
 * hours dialog does.
 */
export const BOOKING_RESOURCES_SECTION: ManualSection = {
  id: 'resources',
  title: 'Resources',
  summary: 'The people, places and equipment that get booked, their opening hours, and closed days.',
  tutorials: [
    {
      id: 'add-a-resource',
      title: 'Add a resource',
      features: [BOOKING_FEATURE.manageServices],
      screenshots: [
        {
          id: 'list',
          alt: 'The Resources section of Booking, with no resources yet, and Closed days under it.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Booking' } }, { click: { role: 'button', name: 'Resources' } }],
        },
      ],
      body: md`
        A resource is who or what gets booked: a person, a counter, a machine. Two bookings never
        share a resource at the same time.

        1. In **Booking**, choose **Resources**, then **Add a resource**.
        2. Type its **Name**.
        3. Choose its **Kind**: **Staff** (a person who is booked), **Place** (a counter, a chair, a
           room) or **Equipment** (a printer, a machine).
        4. For **Staff**, you may choose the **Member** it is. Linked, they are the one reminded of
           their bookings; otherwise everybody at the desk is.
        5. Choose **Save**.

        ![The Resources section](shot:list)

        A new resource has no opening hours, so nothing can be booked with it yet. Set its hours next
        (below), and add it to the services it performs under **Services**.
      `,
    },
    {
      id: 'set-opening-hours',
      title: 'Set opening hours',
      features: [BOOKING_FEATURE.manageServices],
      body: md`
        1. Choose **Set hours** (or **Hours**, once it has some) on the resource.
        2. Tick each day it is open. An unticked day shows **Closed**.
        3. Set **From** and **to** for the day. **Add a stretch** adds a second stretch, for example
           to close over lunch.
        4. **Copy to open days** copies a day's hours to every other open day.
        5. Choose **Save hours**.

        The hours are in the **workspace's** time zone, whatever your device says. A booking must fit
        inside one stretch.

        Bookings already made outside the new hours stay as they are. Move or cancel them from the
        **Day**.
      `,
    },
    {
      id: 'close-a-day',
      title: 'Close a day',
      features: [BOOKING_FEATURE.manageServices],
      body: md`
        For a holiday, or a day off for one person or machine.

        1. Under **Closed days**, choose **Close a day**.
        2. In **Who or what is closed**, choose **Everything — the whole workspace** or one resource.
        3. Choose the **Day**. Leave **The whole day** ticked, or untick it and set **From** and **To**.
        4. Optionally, say **Why**: "Holiday", "Machine service".
        5. Choose **Close the day**.

        Bookings already made on that day stay as they are. Move or cancel them from the **Day**.
        To open the day again, choose **Reopen** beside it in **Closed days**, and confirm.
      `,
    },
    {
      id: 'change-or-archive-a-resource',
      title: 'Change, archive or restore a resource',
      features: [BOOKING_FEATURE.manageServices],
      body: md`
        **Edit** changes its name, kind or member. **Archive** stops it being booked. Tick
        **Show archived** and choose **Restore** to bring it back.
      `,
    },
  ],
};
