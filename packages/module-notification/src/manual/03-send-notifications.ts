import { type ManualSection, md } from '@kwtech/module-kit';
import { NOTIFICATION_FEATURE } from '../feature-keys.js';

/**
 * `/admin/notifications`, "Send notifications" in the side bar's
 * Administration group: Compose and Sent.
 *
 * ⚠ Staff only, so it is explained and not pictured: the manual's demo shop
 * owner is not the platform's staff, and a picture of a page most readers
 * cannot open would suggest they can.
 */
export const SEND_NOTIFICATIONS_SECTION: ManualSection = {
  id: 'send-notifications',
  title: 'Send notifications',
  summary: 'For the people who run the app: sending a notice to chosen people, and taking one back.',
  tutorials: [
    {
      id: 'send-a-notification',
      title: 'Send a notification',
      features: [NOTIFICATION_FEATURE.send],
      body: md`
        This page is for the people who run the app. It sends a notification from the platform itself,
        to the people you choose.

        1. Open **Send notifications** in the **Administration** group of the side bar. The **Compose**
           tab opens.
        2. Under **Recipients**, search people by name or email and pick each one.
        3. Under **Type**, choose **Info**, **Success**, **Warning** or **Alert**: how it looks, and
           how long its pop-up stays.
        4. Under **Message**, type a **Title**, and **Details** if there is more to say.
        5. Optional: under **Button**, tick **Add a button to the notification**, then type its **Label**
           and **Link**.
        6. Check the **Preview**, then choose **Send notification**.

        People see it from "Platform", not from you. To message somebody personally, use chat.
      `,
    },
    {
      id: 'see-what-was-sent',
      title: 'See what was sent',
      features: [NOTIFICATION_FEATURE.send],
      body: md`
        The **Sent** tab lists every notification sent from this page, and those the system sent, by day:
        its type, who sent it, when, and how many people have read it.

        - **Everyone’s** or **Sent by me** chooses whose sends are listed.
        - **Refresh** reads the list again; **Show older** goes further back.
      `,
    },
    {
      id: 'recall-a-notification',
      title: 'Recall a notification',
      features: [NOTIFICATION_FEATURE.manage],
      body: md`
        Sent something by mistake? Take it back from everybody who got it.

        1. Open the **Sent** tab.
        2. Choose **Recall** on the notification, then **Recall** again to confirm.

        It disappears from every inbox that has it, including screens open right now, and is marked
        **Recalled** in the list. Anyone who already read it has seen it: a recall cannot undo that.
        Notifications the system sent can be recalled too.
      `,
    },
  ],
};
