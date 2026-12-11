import { type ManualSection, md } from '@kwtech/module-kit';
import { AUTH_FEATURE } from '../features.js';

/**
 * Administration → Platform users: the platform staff's Users pages, every
 * account on the app, and what can be done to one (#311).
 *
 * "Invite a user" opens from here but is explained in module-permissions'
 * Roles section: its key (`roles:grant_app`) is that module's, and this one
 * may not import it. The Platform role list on the edit page takes the same
 * key, so it is described in prose only.
 *
 * Words people see are quoted exactly as `src/react/admin/users-page.tsx`,
 * `user-detail-page.tsx`, `user-edit-page.tsx` and `user-form.tsx` print them;
 * change both together.
 */
export const AUTH_PLATFORM_USERS_SECTION: ManualSection = {
  id: 'platform-users',
  title: 'Platform users',
  summary: 'For the platform’s staff: every account on the app, editing one, password resets, sessions and suspension.',
  tutorials: [
    {
      id: 'find-an-account',
      title: 'Find and open an account',
      features: [AUTH_FEATURE.usersRead],
      body: md`
        1. Open **Users** under **Administration** in the side bar.
        2. Type in **Search by email, name or username**, and narrow with **All accounts**, **Active** or
           **Suspended**.
        3. Each row shows the **Account**, **Username**, **Platform role**, how many **Organizations** it
           belongs to (**Platform only** for none), its **Status**, when it **Last signed in** and when it
           was **Created**.
        4. Double-click a row, or choose the name, to open the account.

        The account's page shows its **Status**, whether **Two-step verification** is on, how many
        devices it is **Signed in on**, its **Last signed in** and **Created** times, the organizations it
        **Belongs to** with its role in each, and every device under **Signed in on** with the browser,
        address and when it was last used.
      `,
    },
    {
      id: 'edit-an-account',
      title: 'Change an account’s name, username or platform role',
      features: [AUTH_FEATURE.usersUpdate],
      body: md`
        1. Open the account and choose **Edit profile** (or **Edit** on the **Users** list).
        2. Change the **Display name** or **Username**.
        3. If you may give platform roles, choose the **Platform role**, or **No platform role**. You can
           only give a role whose rights you hold yourself.
        4. Choose **Save changes**.

        The **Email address** cannot change: invitations, member lookups and password resets all read it.
      `,
    },
    {
      id: 'help-someone-back-in',
      title: 'Help someone back into their account',
      features: [AUTH_FEATURE.usersUpdate],
      body: md`
        Open the account. Under **Account actions**:

        - **Send a password reset** emails them a reset link. It never sets a password for them.
        - **Sign out everywhere** ends every session on every device, for a lost phone or a shared
          computer left signed in.
        - **Remove two-step verification** is for someone who lost their phone and their recovery codes.
          They sign in with a password alone until they turn it on again. You are asked to confirm.

        The page says what was done.
      `,
    },
    {
      id: 'suspend-an-account',
      title: 'Suspend an account, or lift the suspension',
      features: [AUTH_FEATURE.usersDisable],
      body: md`
        1. Open the account.
        2. Under **Account actions**, choose **Suspend this account**, and confirm.

        They are signed out everywhere at once and cannot sign in again. Accounts are never deleted.

        To undo it, open the account and choose **Lift the suspension**. They can sign in again; their old
        sessions are not restored.
      `,
    },
  ],
};
