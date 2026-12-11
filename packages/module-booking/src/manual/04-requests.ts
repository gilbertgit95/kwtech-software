import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKING_FEATURE } from '../feature-keys.js';

/**
 * Booking → Requests: bookings customers asked for on the public page,
 * waiting for the desk (#311). The section shows only once online booking is
 * on, or while any request waits, so it has no screenshot: the demo
 * workspace starts with online booking off.
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`components/requests-section.tsx`, `components/day-section.tsx`,
 * `components/booking-dialogs.tsx`); change both together.
 */
export const BOOKING_REQUESTS_SECTION: ManualSection = {
  id: 'requests',
  title: 'Requests',
  summary: 'Bookings customers asked for online, waiting for you to confirm or decline them.',
  tutorials: [
    {
      id: 'confirm-or-decline-a-request',
      title: 'Confirm or decline a request',
      features: [BOOKING_FEATURE.manageAppointments],
      body: md`
        With online booking on (see [Settings](/manual/booking/settings)), customers ask for a time on
        your public booking page. Each request holds its time until you confirm or decline it. The
        **Requests** section shows how many are waiting, from any section of Booking.

        1. In **Booking**, choose **Requests**.
        2. Choose a request to open it. Check the customer and, under **In the CRM**, link them to their
           record if they are already there.
        3. Choose **Confirm**. Or choose **Decline**, give a **Reason** if you like, and choose
           **Decline the request**.

        A request nobody answers lapses on its own, after the time set in **Unanswered requests
        lapse**, or when its time arrives if that is sooner.

        **Common questions**

        - *Is the customer told?* Not yet: the app sends customers nothing. They see where their
          booking stands on the private link they were shown when they asked.
        - *There is no Requests section.* Online booking is off, and nothing is waiting.
      `,
    },
  ],
};
