import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Roles: the role list, the role editor, turning a role off,
 * platform roles, and inviting somebody with a platform role (#311).
 *
 * The invitation lives here rather than beside the Users page it is opened
 * from: its key is this module's (`roles:grant_app`), and module-auth, which
 * owns the Users page, may not import it.
 *
 * Words people see are quoted exactly as `roles-page.tsx`, `role-new-page.tsx`,
 * `role-edit-page.tsx`, `role-form.tsx` and `invite-user-page.tsx` print them;
 * change both together.
 */
export const PERMISSIONS_ROLES_SECTION: ManualSection = {
  id: 'roles',
  title: 'Roles',
  summary: 'For the platform’s staff: what each role allows, making and changing roles, and platform roles.',
  tutorials: [
    {
      id: 'see-roles',
      title: 'See the roles and what each allows',
      features: [FEATURE.rolesRead],
      body: md`
        A **role** is exactly the list of things it allows: nothing is inherited from another role. A
        person holds one role in the organization and one in each workspace they are in, and what they
        may do is what those roles allow, as far as the organization's plan includes it.

        1. Open **Roles** under **Administration** in the side bar.
        2. The table shows each role's **Key**, **Label**, **Who it is for**, **Level**, how many
           **Features** it carries, its **Status** (**Active** or **Disabled**) and its **Source**
           (**Built in** or **Custom**).
        3. Double-click a role to open it.

        The **Level** says where a role applies: **Workspace** (inside one workspace), **Organization**
        (across one organization) or **App** (across the whole platform, for its staff).

        **Built in** roles come with the app and cannot be edited: the app rewrites them with every
        update. To make a variation, create a new role and clone the built-in one into it.
      `,
    },
    {
      id: 'create-a-role',
      title: 'Create a role',
      features: [FEATURE.rolesCreate],
      body: md`
        1. On **Roles**, choose **New role**.
        2. Fill in:
           - **Key**: lower-case words joined by hyphens, such as \`shift-lead\`.
           - **Label**: what a person reads in a role list.
           - **Description** (optional): one line for whoever gives the role out: who it is for, what it can
             and can't do.
           - **Icon** (optional): the badge drawn beside the role.
           - **Level**: **Workspace — inside one workspace**, **Organization — inside one organization**
             or **Platform — applies in every organization**. It cannot change later.
        3. Choose **Create role**. The role's editor opens, to choose what it allows.

        Then follow *Change what a role allows*, below.
      `,
    },
    {
      id: 'edit-a-role',
      title: 'Change what a role allows',
      features: [FEATURE.rolesUpdate],
      body: md`
        1. On **Roles**, double-click the role.
        2. Under **Features**, tick what the role allows. A whole group can be ticked at once, and
           **Search features…** finds one by name.
        3. Optionally, **Clone from…** another role: **Replace** swaps the current ticks for that role's,
           **Add to current** keeps both. Anything that cannot be copied is listed with why.
        4. Under **Limits**, set how many of something the role allows, where the role has a say. Blank
           means this role does not set it.
        5. Choose **Save changes**.

        The change applies to everyone holding the role, on their next action.

        **Common questions**

        - *A feature I need is not in the list.* Only features you hold yourself are listed, and only those
          the role's level can give: you cannot give a right you do not have.
        - *It says "This role is not editable."* It is built in. Create a new role and clone this one.
      `,
    },
    {
      id: 'disable-a-role',
      title: 'Turn a role off, or back on',
      features: [FEATURE.rolesDisable],
      body: md`
        Roles are never deleted. To stop one granting anything:

        1. Open the role.
        2. At the bottom, choose **Disable this role**, and confirm with **Disable**.

        Nobody loses the role and nothing is deleted, but it allows nothing until it is turned back on.
        A disabled role says so at the top of its page; choose **Enable** there to turn it back on.
      `,
    },
    {
      id: 'platform-roles',
      title: 'Platform roles',
      features: [FEATURE.rolesManageApp],
      body: md`
        Roles at the **Platform** level apply across every organization. They are for the people who run
        the app, such as support staff, never for a business's own staff.

        Creating or changing a platform role takes an extra right of its own, beside the right to create
        or change roles. Without it the app refuses, and says why.
      `,
    },
    {
      id: 'invite-a-platform-user',
      title: 'Invite someone with a platform role',
      features: [FEATURE.rolesGrantApp],
      body: md`
        For a new member of the platform's own staff, who belongs to no organization:

        1. Open **Users** under **Administration** and choose **Invite a user**.
        2. Type their **Email address**.
        3. Choose their **Platform role**. Each role shows how many rights it carries.
        4. Choose **Send invitation**.

        The account is made when they accept, with a password only they know. The link lasts seven days
        and works once.

        The same right shows the **Platform role** list when you edit an account (see **Platform users**).

        **Common questions**

        - *It says there is no platform role I can give.* A role can only be given by somebody who holds
          everything it allows.
      `,
    },
  ],
};
