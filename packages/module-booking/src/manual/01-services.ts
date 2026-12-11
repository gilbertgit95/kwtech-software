import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKING_FEATURE } from '../feature-keys.js';

/**
 * Booking → Services: what a customer books (#311). First in the chapter,
 * although the app opens on the Day: nothing can be booked until a service
 * and a resource exist, and a new reader starts here.
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`booking-app.tsx`, `components/services-section.tsx`); change both together.
 */
export const BOOKING_SERVICES_SECTION: ManualSection = {
  id: 'services',
  title: 'Services',
  summary: 'What a customer books: its name, how long it takes, and who performs it.',
  tutorials: [
    {
      id: 'add-a-service',
      title: 'Add a service',
      features: [BOOKING_FEATURE.manageServices],
      screenshots: [
        {
          id: 'list',
          alt: 'The Services section of Booking, with no services yet and the Add a service button.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Booking' } }, { click: { role: 'button', name: 'Services' } }],
        },
        {
          id: 'form',
          alt: 'The Add a service dialog: Name, Length, Price, the time kept clear before and after, and Performed by.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Booking' } },
            { click: { role: 'button', name: 'Services' } },
            { click: { role: 'button', name: 'Add a service' } },
          ],
          clip: { role: 'dialog', name: 'Add a service' },
        },
      ],
      body: md`
        A service is what a customer books: a haircut, a photo session, an hour at a machine.

        1. Open the **Apps** page of your workspace, choose the **Booking** tab, then **Services**.
        2. Choose **Add a service**.
        3. Type its **Name** and its **Length, in minutes**.
        4. Optionally, type a **Price**. It is shown, never charged.
        5. If it needs time to get ready or to clear up, set **Kept clear before, in minutes** and
           **Kept clear after, in minutes**. Nothing else is booked in that time.
        6. Under **Performed by**, choose the people, places or equipment that can do it.
        7. Choose **Save**.

        ![The Services section](shot:list)

        ![The Add a service dialog](shot:form)

        **Common questions**

        - *"Performed by" is empty.* There are no resources yet. Add one under **Resources** (see
          [Resources](/manual/booking/resources)), then come back, choose **Edit** on the service and
          choose it there.
        - *It says "Nobody performs it yet, so it cannot be booked."* Same answer: choose who performs it.
      `,
    },
    {
      id: 'change-or-archive-a-service',
      title: 'Change, archive or restore a service',
      features: [BOOKING_FEATURE.manageServices],
      body: md`
        **To change it:** choose **Edit** on the service, change what is needed, and choose **Save**.
        Changing the length does not move bookings already made: each keeps the time it was booked
        with.

        **To stop offering it:** choose **Archive**. It is no longer offered for new bookings.

        **To bring it back:** tick **Show archived**, then choose **Restore** on it.
      `,
    },
  ],
};
