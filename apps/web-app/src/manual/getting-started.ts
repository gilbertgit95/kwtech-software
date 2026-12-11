import { APP_HUB_FEATURE } from '@kwtech/module-app-hub';
import { AUTH_FEATURE } from '@kwtech/module-auth';
import { defineManualChapter, md } from '@kwtech/module-kit';

/**
 * Part 1, chapter 1: what everybody meets before and around the sub-apps
 * (#302, #307).
 *
 * The APP's chapter, not a module's: signing in, the account pages and the
 * Apps page are spread over module-auth, module-app-hub and the app's own
 * header, and a reader meets them as one thing. Each tutorial still names the
 * keys it explains, so renaming one of them breaks this file rather than
 * leaving the words behind.
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const GETTING_STARTED_CHAPTER = defineManualChapter({
  id: 'getting-started',
  title: 'Getting started',
  part: 'core',
  summary: 'Signing in, keeping your account safe, finding your way around, and making the app look the way you like.',
  sections: [
    {
      id: 'signing-in',
      title: 'Signing in',
      summary: 'Getting into the app, the two-step check, and what to do when you forget your password.',
      tutorials: [
        {
          id: 'sign-in',
          title: 'Sign in',
          features: [],
          screenshots: [{ id: 'page', alt: 'The sign-in page.', path: '/auth/signin', as: 'signed-out' }],
          body: md`
            You need an account first. Accounts are made by an invitation from somebody in your
            organization, or by the person who looks after the app.

            1. Open the app's address in your browser.
            2. Type your **Email or username** and your **Password**.
            3. Choose **Sign in**.

            If two-step verification is on for your account, the app asks for a code next. See
            [the two-step check](#two-step-check).

            **Common questions**

            - *It says my details are wrong, but I am sure they are right.* The app gives the same message
              for a wrong email and a wrong password, on purpose, so nobody can find out who has an account.
              Check for a stray space, then use **Forgot your password?**.
            - *It says it cannot reach the server.* The app itself is not answering. Your password is not
              the problem: ask whoever looks after the app.
          `,
        },
        {
          id: 'two-step-check',
          title: 'The two-step check',
          features: [],
          body: md`
            With two-step verification on, signing in takes your password **and** a code.

            1. After your password, the **Two-step verification** page opens.
            2. Open your authenticator app and type the 6-digit code it shows for this account.
               Or, if email codes are on, choose **Email me a code** and type the code from your email.
               It works for 10 minutes.
            3. Choose **Continue**.

            **Lost your device?** Choose **Use a recovery code** and type one of the codes you saved when you
            turned two-step verification on. Each code works once.
          `,
        },
        {
          id: 'forgot-password',
          title: 'Forgot your password',
          features: [],
          body: md`
            1. On the sign-in page, choose **Forgot your password?**.
            2. Type your email address and choose **Send reset link**.
            3. Open the email and follow its link.
            4. Type a new password twice and save it. Then sign in with it.

            The page says the same thing whether or not the address has an account, so it cannot be used
            to find out who uses the app. No email after a few minutes? Check your spam folder, then ask
            whoever looks after the app.
          `,
        },
        {
          id: 'accept-an-invitation',
          title: 'Accept an invitation',
          features: [],
          body: md`
            Somebody in an organization invited you by email.

            1. Open the link in the invitation email.
            2. If you have no account yet, choose a password to make one. If you do, sign in.
            3. Accept the invitation. The organization, and the workspaces you were given, now appear in
               your switchers (see [Moving around](/manual/getting-started/moving-around)).

            An invitation is for the email address it was sent to. Signed in as somebody else? Sign out
            first, then open the link again.
          `,
        },
      ],
    },
    {
      id: 'your-account',
      title: 'Your account',
      summary: 'Your name, your password, two-step verification and where you are signed in.',
      tutorials: [
        {
          id: 'open-your-account',
          title: 'Open your account pages',
          features: [],
          screenshots: [
            {
              id: 'menu',
              alt: 'The account menu, open, with Profile, Security, Install app, User manual and Sign out.',
              path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
              steps: [{ click: { role: 'button', name: 'Account menu' } }],
            },
          ],
          body: md`
            Choose your name or picture in the top-right corner of the app. The menu that opens has your
            account pages, **Install app**, **User manual** and **Sign out**.
          `,
        },
        {
          id: 'edit-your-profile',
          title: 'Change your name or username',
          features: [AUTH_FEATURE.accountProfileWrite],
          body: md`
            1. Open **Profile** from your account menu.
            2. Change your **Display name** or **Username**.
            3. Choose **Save changes**.

            Your email address cannot be changed here: it is who you are to the app. Ask whoever looks
            after the app if it has to change.
          `,
        },
        {
          id: 'change-your-password',
          title: 'Change your password',
          features: [],
          body: md`
            1. Open **Security** from your account menu.
            2. Under **Password**, type your **Current password**, then the **New password** twice.
            3. Choose **Change password**.
          `,
        },
        {
          id: 'turn-on-two-step-verification',
          title: 'Turn on two-step verification',
          features: [AUTH_FEATURE.accountTwoFactorEnrol],
          screenshots: [{ id: 'security', alt: 'The Security page.', path: '/settings/security' }],
          body: md`
            Two-step verification means a stolen password is not enough to get into your account.

            **With an authenticator app** (recommended):

            1. Open **Security** from your account menu.
            2. Under **Authenticator app**, choose **Turn on**.
            3. Open your authenticator app, add an account, and scan the QR code. Can't scan it? Type the
               key shown under it by hand.
            4. Type the code the authenticator app shows, and confirm.
            5. Save the **Recovery codes** somewhere safe, away from your phone. They are the way back in if
               the phone is lost.

            **With email codes:** under **Email codes**, choose **Turn on email codes**. A code is then
            emailed each time you sign in.
          `,
        },
        {
          id: 'turn-off-two-step-verification',
          title: 'Turn off two-step verification',
          features: [AUTH_FEATURE.accountTwoFactorRemove],
          body: md`
            1. Open **Security** from your account menu.
            2. Choose **Turn off two-step verification** for the method to remove, and confirm with your
               password.

            With two methods on, turning one off leaves the other on.
          `,
        },
        {
          id: 'sign-out-everywhere',
          title: 'Sign out everywhere',
          features: [],
          body: md`
            Left the app signed in on a computer that is not yours? On **Security**, under
            **Sign out everywhere**, end every session but this one. The other devices go back to the
            sign-in page the next time they do anything.
          `,
        },
      ],
    },
    {
      id: 'moving-around',
      title: 'Moving around',
      summary: 'Organizations, workspaces and the Apps page, where the sub-apps open.',
      tutorials: [
        {
          id: 'organizations-and-workspaces',
          title: 'Switch organization and workspace',
          features: [],
          body: md`
            An **organization** is a business. A **workspace** is one place it works in: a branch, a shop,
            a counter. What you can do is set per workspace, by the role you were given there.

            - The **organization switcher** at the top of the side bar lists every organization you belong
              to. Choose one to move to it.
            - The **workspace switcher** under it lists that organization's workspaces you belong to.

            Missing a workspace? You have not been added to it. Ask the organization's owner.
          `,
        },
        {
          id: 'the-apps-page',
          title: 'Use the Apps page',
          features: [APP_HUB_FEATURE.read],
          screenshots: [
            {
              id: 'page',
              alt: 'The Apps page of a workspace.',
              path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
            },
          ],
          body: md`
            Every sub-app you can use in a workspace opens on its **Apps** page: the queue, tasks, notes,
            the point of sale, and the rest. You only see the sub-apps your role and your organization's
            plan include.

            The page has two views, switched with **Tabs** and **Grid** at its top right:

            - **Tabs**: one app at a time, a tab for each.
            - **Grid**: several apps side by side. Drag an app onto a cell, drag the borders to resize the
              cells, and use **Cell options** to move or empty a cell.

            Your own layout is saved for you, on your account. **Full screen** gives an app the whole screen.
          `,
        },
        {
          id: 'workspace-default-layout',
          title: "Set the workspace's default layout",
          features: [APP_HUB_FEATURE.layoutManage],
          body: md`
            What everybody sees on the Apps page until they make a layout of their own.

            1. Arrange the Apps page the way the workspace should start.
            2. Choose **Save as the workspace default…** and confirm.

            **Remove the workspace default…** takes it away again. Nobody's own layout is changed by either.
          `,
        },
      ],
    },
    {
      id: 'appearance',
      title: 'Appearance',
      summary: 'Light or dark, the colour of the app, and putting the app on a phone.',
      tutorials: [
        {
          id: 'light-and-dark',
          title: 'Light, dark and colour',
          features: [],
          screenshots: [
            {
              id: 'menu',
              alt: 'The appearance menu, open, with Light, Dark, System and the colours.',
              path: '/auth/signin',
              as: 'signed-out',
              steps: [{ click: { role: 'button', name: 'Change appearance' } }],
            },
          ],
          body: md`
            Choose the sun or moon button in the top-right corner, on any page, including the sign-in page.

            - **Light**, **Dark**, or **System** (follow the device's own setting).
            - A colour for the app: **Neutral**, **Ocean**, **Forest** and others.

            The choice is kept on this device.
          `,
        },
        {
          id: 'install-the-app',
          title: 'Put the app on a phone',
          features: [],
          body: md`
            Choose **Install app** in your account menu, or open \`/install\` on the phone, and follow the
            steps for that phone. Once installed, the app opens from the home screen like any other.
          `,
        },
      ],
    },
  ],
});
