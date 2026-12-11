import { type ManualSection, md } from '@kwtech/module-kit';
import { NOTIFICATION_FEATURE } from '../feature-keys.js';

/**
 * `/notifications/preferences`, titled "Notification settings" on screen:
 * pop-ups, sound and the browser's own notifications. Stored in this browser,
 * never on the account, so the text says so first.
 */
export const NOTIFICATION_SETTINGS_SECTION: ManualSection = {
  id: 'notification-settings',
  title: 'Notification settings',
  summary: 'Pop-ups, a sound, and the browser’s own notifications. Kept in this browser, on this device.',
  tutorials: [
    {
      id: 'pop-ups-and-sound',
      title: 'Turn pop-ups and the sound on or off',
      features: [NOTIFICATION_FEATURE.read],
      screenshots: [{ id: 'page', alt: 'The Notification settings page.', path: '/notifications/preferences' }],
      body: md`
        1. Choose the bell, then the gear, **Notification settings**, at the top of its panel.
        2. Under **Pop-ups in the app**, tick or untick **Show a pop-up when a notification arrives**.
        3. Under **Sound**, tick **Play a sound when a notification arrives**, pick a sound, and press
           **Play** once. The sound is off until you turn it on.

        ![Notification settings](shot:page)

        These settings are kept in this browser on this device. Every notification is still kept in your
        list, whatever you choose here.
      `,
    },
    {
      id: 'browser-notifications',
      title: 'Get notifications while the app is in the background',
      features: [NOTIFICATION_FEATURE.read],
      body: md`
        Your browser can tell you about a notification while you are working in another tab or program.
        It shows the title and where it came from, never the full text. The app has to be open in a tab.

        1. Open **Notification settings**.
        2. Under **When this app is in the background**, choose **Turn on browser notifications**.
        3. Allow notifications when your browser asks.
        4. **Show browser notifications in the background** then turns them on and off.

        **Common questions**

        - *It says "Your browser is blocking notifications from this site".* You said no to the browser
          earlier. Allow notifications for this site in the browser's site settings, then come back.
      `,
    },
  ],
};
