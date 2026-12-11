import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Members and invitations: the organization's people, the
 * invitations sent to them, their organization role, and the Access page that
 * explains what each may do (#311).
 *
 * Words people see are quoted exactly as `organization-members-page.tsx`,
 * `organization-sections.tsx` (`MembersSection`, `InvitationsSection`,
 * `MemberRoles`), `role-guide.tsx`, `member-access-link.tsx` and
 * `member-access-page.tsx` print them; change both together.
 */
export const PERMISSIONS_MEMBERS_SECTION: ManualSection = {
  id: 'members-and-invitations',
  title: 'Members and invitations',
  summary:
    'Who is in your organization, inviting staff, their organization role, and why each may or may not do something.',
  tutorials: [
    {
      id: 'see-members',
      title: 'See who is in the organization',
      features: [FEATURE.membersRead],
      screenshots: [
        {
          id: 'page',
          alt: 'The organization’s Members page: the invite row, the members table, and the invitations below it.',
          path: '/organizations/:organizationId/members',
        },
      ],
      body: md`
        Open **Members** under **Organization** in the side bar.

        ![The Members page](shot:page)

        The **Members** table shows each **Person**, their **Status**, their organization **Roles**, and
        the **Workspaces** they are in. Below it, **Invitations** lists everyone who has been asked to
        join, including the invitations that were taken up or withdrawn.

        **What each role is for** opens a short description of every role you can give, so the choice
        is made on what a role does rather than on its name.
      `,
    },
    {
      id: 'invite-staff',
      title: 'Invite a member of staff',
      features: [FEATURE.membersInvite],
      body: md`
        Each person who uses the app should sign in as themselves. Invite them by email; they do not need
        an account yet.

        1. On **Members**, type their email address in the box at the top (\`someone@example.com\`).
        2. Choose the organization role they get on joining, or leave **No role**.
        3. Choose **Invite member** (or press Enter).

        The page says **Invitation sent to** the address, and how long the link lasts. The link takes
        them to sign up, and joins them to the organization when they finish. Each link works once.

        Joining the organization does not open its sub-apps: give them a role in a workspace too (see
        **Workspace members**).

        **Common questions**

        - *It says the address is already a member.* Change their role in the table instead. Inviting
          them again would replace it.
        - *It says the address already has an invitation waiting.* Revoke that one first (below), then
          send another.
        - *It says the email could not be sent.* The invitation exists but did not go out. The mail
          settings of the app need fixing; revoke it and try again later.
      `,
    },
    {
      id: 'revoke-an-invitation',
      title: 'Withdraw an invitation',
      features: [FEATURE.membersInvite],
      body: md`
        1. On **Members**, find the invitation under **Invitations**. Waiting ones show **Waiting**.
        2. Choose **Revoke**, and confirm with **Revoke**.

        The link stops working at once. The row stays in the list as **Revoked**, so it remains visible
        that they were asked, and a new invitation can be sent to the same address.

        Other states you may see: **Joined**, **Expired** and **Declined**. Only waiting invitations can
        be revoked. If somebody other than the invited address took it up, the row says **Accepted by**
        and who.
      `,
    },
    {
      id: 'change-an-organization-role',
      title: 'Change someone’s organization role',
      features: [FEATURE.membersAssignRole],
      body: md`
        An **organization role** applies across every workspace of the organization. Each member holds
        **one**.

        1. On **Members**, find the person.
        2. In their **Roles** column, choose the new role from the list, or **No role** to take it away.

        The change is saved at once, and the page says which role was assigned.

        To combine what two roles allow, create a role that carries both (see **Roles**): the role editor
        can clone an existing role as a starting point.

        Seeing the role as plain text, not a list? Your role does not include changing other people's
        roles.
      `,
    },
    {
      id: 'remove-a-member',
      title: 'Remove someone from the organization',
      features: [FEATURE.membersRemove],
      body: md`
        1. On **Members**, find the person and choose **Remove**.
        2. Confirm with **Remove**.

        Their role and their place in each workspace go with them. Their account is untouched: they keep
        it, and they can be invited back.
      `,
    },
    {
      id: 'see-someones-access',
      title: 'See what someone may do, and why',
      features: [FEATURE.organizationRead],
      body: md`
        Wondering why somebody cannot use something, or can?

        1. On **Members** (the organization's or a workspace's), choose **Access** beside the person, or
           **Your access** beside yourself.
        2. The heading says how many permissions are allowed, for example **42 of 60 allowed**.
        3. Use **All**, **Allowed** and **Not allowed** to filter the list.

        Each line says **Yes** or **No**, and why: a permission needs a role that includes it and, for
        most, a plan that includes it too. Opened from a workspace, the page counts that workspace's role
        as well as the organization's.

        You can always see your own access. Seeing other people's takes the right to change their roles.
      `,
    },
  ],
};
