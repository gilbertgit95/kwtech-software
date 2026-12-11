import { type ManualSection, md } from '@kwtech/module-kit';
import { POS_FEATURE } from '../feature-keys.js';

/** Settings: what every till in the store shares. Words quoted as `settings-section.tsx` prints them. */
export const SETTINGS_SECTION: ManualSection = {
  id: 'settings',
  title: 'Settings',
  summary: 'The time zone, the order sounds and the keyboard shortcuts every till in the store uses.',
  tutorials: [
    {
      id: 'store-settings',
      title: 'Time zone and order sounds',
      features: [POS_FEATURE.manageSettings],
      screenshots: [
        {
          id: 'store',
          alt: 'The Settings tab, on Store: the time zone and the order sounds.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Point of sale' } }, { click: { role: 'button', name: 'Settings' } }],
        },
      ],
      body: md`
        Open **Point of sale**, choose **Settings**, then **Store**.

        ![The Store settings](shot:store)

        - **Time zone** decides which day a sale belongs to, when "today" starts, and the time on receipts. It is
          the workspace's time zone, shared with its other apps: change it in the workspace's settings, under
          **Administration**.
        - **Order sounds** are what the Cashier screen plays when an order arrives or changes. Choose them and
          choose **Save order sounds**. Each cashier may keep their own instead, from the sound button on their
          Cashier screen.
      `,
    },
    {
      id: 'hot-keys',
      title: 'Set the keyboard shortcuts',
      features: [POS_FEATURE.manageSettings],
      body: md`
        1. On **Settings**, choose **Hot keys**.
        2. Click the field beside an action and press the key you want. Enter, Esc, Tab and the arrows are fixed,
           and keys the browser needs (F5, F11, F12, Ctrl+P …) cannot be used.
        3. **Item keys** ring up one item in one press: choose **Add item key**, pick the item, and press a
           function key such as Shift+F1.
        4. Choose **Save hot keys**. Open tills pick up the new keys on their own.

        **Reset actions to the defaults** puts the actions back as they came. Every till in the store uses these
        keys.
      `,
    },
  ],
};
