import { type ManualSection, md } from '@kwtech/module-kit';
import { NOTIFICATION_FEATURE } from '../feature-keys.js';

/**
 * The bell in the app header, the pop-ups, and the Notifications page with
 * its tabs, filters and pages.
 *
 * Words people see are quoted exactly as `src/react/` prints them; change both
 * together. Pop-ups come and go in seconds, so they are described and not
 * pictured.
 */
export const NOTIFICATIONS_SECTION: ManualSection = {
  id: 'notifications',
  title: 'Notifications',
  summary: 'The bell in the app header, the pop-ups, and the full list of everything the app told you.',
  tutorials: [
    {
      id: 'the-bell',
      title: 'Check your notifications',
      features: [NOTIFICATION_FEATURE.read],
      screenshots: [
        {
          id: 'panel',
          alt: 'The notifications panel open under the bell.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'button', name: 'Notifications' } },
            { waitFor: { role: 'dialog', name: 'Notifications' } },
          ],
          clip: { role: 'dialog', name: 'Notifications' },
        },
      ],
      body: md`
        The app tells you when something happens that you should know about, such as a job that
        finished or something that needs your attention. Messages from people are chat, not notifications.

        1. Choose the bell, **Notifications**, in the app header. A number on it counts what you have not
           read, and the browser tab shows it too, as **(3)** in front of the title.
        2. The panel shows your latest notifications, unread first. Choose one to mark it read, or its
           button to go where it points.
        3. **Mark all read** marks them all. **View all notifications** opens the full list.

        ![The notifications panel](shot:panel)

        Times are shown in your own time zone, the one your device is set to.

        **Common questions**

        - *There is a small dot on the bell.* The live connection dropped and the app is reconnecting.
          New notifications appear once it is back. If it stays down, the panel says so and offers
          **Retry now**.
        - *It says "The link on this notification has expired".* What it pointed to is gone. The
          notification is kept, without its button.
      `,
    },
    {
      id: 'pop-ups',
      title: 'Pop-ups',
      features: [NOTIFICATION_FEATURE.read],
      body: md`
        A new notification also pops up at the top of the screen for a moment, with its title and where
        it came from.

        - They go by themselves after two or three seconds. Pointing at one keeps it there.
        - Close one sooner with its close button, or press **Esc** for the newest.
        - Choose a pop-up to open it.
        - Missed some while you were away? One pop-up says how many arrived, for example
          "3 notifications arrived while you were offline." Each alert still gets its own.

        Whatever pops up is also kept in your list. To turn pop-ups off, see **Notification settings**.
      `,
    },
    {
      id: 'all-notifications',
      title: 'See all your notifications',
      features: [NOTIFICATION_FEATURE.read],
      screenshots: [{ id: 'page', alt: 'The Notifications page.', path: '/notifications' }],
      body: md`
        1. Choose the bell, then **View all notifications**.
        2. The tabs at the top choose what to show: **All**, **Unread** or **Archived**.
        3. Narrow the list with the filters:
           - **Order**: **Unread first** or **Newest first**.
           - **Type**: **Info**, **Success**, **Warning** or **Alert**.
           - **Source**: what it is about, when there is more than one.
           - **From**: **Platform-wide**, or one of your organizations.

           **Clear filters** shows everything again.
        4. At the bottom, **Previous** and **Next** move between pages, and **Show** sets how many are on
           a page.

        ![The Notifications page](shot:page)

        The list covers every organization you belong to, and new notifications arrive while it is open.
        On a later page, a button such as **1 new notification** takes you back to the top. Long
        notifications have **Show more**.
      `,
    },
    {
      id: 'read-unread-archive',
      title: 'Mark read, unread or archive',
      features: [NOTIFICATION_FEATURE.read],
      body: md`
        On the **Notifications** page, point at a notification to see its tools:

        - **Mark as read** or **Mark as unread**.
        - **Archive** moves it out of the way, to the **Archived** tab. **Move back to inbox** brings it
          back.

        **For several at once:** tick the box on each one (or **Select all on this page**), then use
        **Mark read**, **Mark unread** or **Archive** in the bar at the bottom. **Clear selection**
        unticks them.

        Nothing is ever deleted: archiving only tidies the list.
      `,
    },
  ],
};
