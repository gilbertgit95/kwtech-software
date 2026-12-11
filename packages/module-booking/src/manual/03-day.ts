import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKING_FEATURE } from '../feature-keys.js';

/**
 * Booking → Day: the day's bookings, making one, and everything done to it
 * after (#311).
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`components/day-section.tsx`, `components/booking-dialogs.tsx`,
 * `components/crm-customer.tsx`, `view/day.ts`, `domain/slots.ts`); change
 * both together.
 *
 * ⚠ The day and every time are the WORKSPACE's (`useWorkspaceTimeZone`), and
 * the text says so.
 */
export const BOOKING_DAY_SECTION: ManualSection = {
  id: 'day',
  title: 'Day',
  summary: 'The day’s bookings, taking a new one, and marking, moving or cancelling it.',
  tutorials: [
    {
      id: 'see-the-day',
      title: 'See the day’s bookings',
      features: [BOOKING_FEATURE.read],
      screenshots: [
        {
          id: 'day',
          alt: 'The Day in Booking: the day picker, the week strip, the four counts and an empty day.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Booking' } }],
        },
      ],
      body: md`
        Booking opens on **Day**: today's bookings, in time order.

        1. Open the **Apps** page of your workspace and choose the **Booking** tab.
        2. Move between days with the arrows, or a day of the week strip. **Today** comes back to
           today.
        3. Choose a booking to see its details and its **History**.

        ![The Day](shot:day)

        The counts at the top say how many are **Still to come**, **Waiting to be confirmed**,
        **Here now** and **Done**.

        Days and times are the **workspace's**, whatever your device's time zone, so everybody at the
        desk sees the same 2:30 PM.

        **Common questions**

        - *It says "Not live — other people's bookings show when you reload."* The app lost its live
          connection. Reload the page.
      `,
    },
    {
      id: 'make-a-booking',
      title: 'Make a booking',
      features: [BOOKING_FEATURE.manageAppointments],
      body: md`
        1. On **Day**, choose **New booking**.
        2. Choose the **Service** and the **Day**.
        3. Under **Time**, choose one of the free times. They are listed under each resource that
           performs the service, so the time you choose also says who it is with.
        4. Choose the **Customer** from the CRM by searching their name, company, phone or e-mail. Or,
           for a walk-in, leave it empty and type the **Customer’s name**, and a **Phone** or **E-mail**
           if they give one.
        5. Add a **Note** if needed, and choose **Book**.

        **No double booking.** Only free times are offered: inside the resource's opening hours, not on
        a closed day, and clear of every other booking, with the time the service keeps clear before
        and after. If somebody else takes the same time a moment before you, the app says
        "That time has just been taken — choose another".

        **Common questions**

        - *It says "Nothing can be booked yet."* Add a service, and a resource that performs it with
          its opening hours, first. See [Services](/manual/booking/services).
        - *No free times show.* The day is closed, the resource has no hours that day, or every time
          is taken. Try another day.
      `,
    },
    {
      id: 'work-a-booking',
      title: 'Mark arrived, done or no-show',
      features: [BOOKING_FEATURE.manageAppointments],
      body: md`
        Open the booking. The buttons offered depend on where it stands:

        - **Confirm**: for a booking **Waiting to be confirmed**.
        - **Mark arrived**: the customer is here.
        - **Mark done**: it is finished.
        - **No-show**: the customer did not come.

        Each step is kept in the booking's **History**.
      `,
    },
    {
      id: 'move-or-correct-a-booking',
      title: 'Move a booking or correct its details',
      features: [BOOKING_FEATURE.manageAppointments],
      body: md`
        **To move it:** open the booking, choose **Move**, pick the **New day** and a **New time**, and
        choose **Move the booking**. Only free times are offered, as when booking.

        **To correct it:** choose **Correct details**, fix the customer's name, phone, e-mail or the
        note, and choose **Save**.

        Under **In the CRM**, staff can link the booking to the customer's CRM record, or choose
        **Unlink from the CRM**.
      `,
    },
    {
      id: 'cancel-a-booking',
      title: 'Cancel a booking',
      features: [BOOKING_FEATURE.cancelAppointments],
      body: md`
        1. Open the booking and choose **Cancel booking**.
        2. Type the **Reason**. It is kept with the booking.
        3. Choose **Cancel the booking**. **Keep it** goes back without cancelling.

        The time is free again for somebody else.
      `,
    },
  ],
};
