import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKING_FEATURE } from '../feature-keys.js';

/**
 * Booking → Settings: the workspace's booking rules, and the public booking
 * page customers use (#311).
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`components/settings-section.tsx`, `view/settings.ts`,
 * `pages/public-booking-page.tsx`, `pages/manage-booking-page.tsx`); change
 * both together.
 */
export const BOOKING_SETTINGS_SECTION: ManualSection = {
  id: 'settings',
  title: 'Settings',
  summary: 'Start times, reminders for staff, and taking bookings online with your own link.',
  tutorials: [
    {
      id: 'at-the-desk',
      title: 'Start times and staff reminders',
      features: [BOOKING_FEATURE.manageSettings],
      body: md`
        1. In **Booking**, choose **Settings**.
        2. Under **At the desk**, choose the **Start times**: how far apart the times a booking can
           start are.
        3. Choose **Remind staff**: how long before a booking a notification goes to whoever it is
           with, or to everybody at the desk for a place or a machine. **Off — no reminder** sends none.
        4. Choose **Save changes**. **Discard** throws your changes away.
      `,
    },
    {
      id: 'take-bookings-online',
      title: 'Take bookings online',
      features: [BOOKING_FEATURE.manageSettings],
      body: md`
        Give customers a link where they ask for a time themselves.

        1. In **Booking**, choose **Settings**.
        2. Under **Online booking**, type the **Name shown to customers** and, if you like,
           **A note under the name**: where to find you, what to bring.
        3. Turn on **Take bookings online**.
        4. Under **Rules for customers**, choose:
           - **How soon**: the notice you need.
           - **How far ahead**: the furthest day on offer.
           - **Cancel or change**: until when customers may change it themselves. After this, they
             contact you.
           - **Unanswered requests lapse**: how long a request waits for you.
        5. Choose **Save changes**.

        **Your booking link** then appears with its QR code. **Copy link** copies it, **Open page**
        shows it as customers see it, and you can print the code for the counter. **Replace link**
        makes a new link and stops the old one working.

        These rules bind customers only. Staff can always book, move and cancel.

        **Common questions**

        - *What does the customer see?* Four steps: **What would you like to book?**, **Which day?**,
          **What time?** and **Your details**. Sending it makes a request, which shows under
          [Requests](/manual/booking/requests). They are then shown a private link to their booking,
          where they can see whether it was confirmed, and change or cancel it within your rules.
        - *I turned it off.* The link then shows that bookings are not being taken. Bookings already
          asked for keep their own links.
      `,
    },
  ],
};
