import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Workspace members: who is in a workspace and the role each
 * holds there, which is what opens the sub-apps (#311).
 *
 * Words people see are quoted exactly as
 * `organization-workspace-members-page.tsx` and `workspace-sections.tsx`
 * (`WorkspaceMembers`, `WorkspaceMemberRole`, `AddWorkspaceMemberDialog`)
 * print them; change both together.
 */
export const PERMISSIONS_WORKSPACE_MEMBERS_SECTION: ManualSection = {
  id: 'workspace-members',
  title: 'Workspace members',
  summary: 'Adding people to a workspace, the role each holds there, and taking them out again.',
  tutorials: [
    {
      id: 'add-to-a-workspace',
      title: 'Add someone to a workspace',
      features: [FEATURE.workspaceMembersAdd],
      screenshots: [
        {
          id: 'dialog',
          alt: 'The Add someone dialog: a search box, the organization’s members, and the Workspace role list.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/members',
          steps: [{ click: { role: 'button', name: 'Add member' } }],
          clip: { css: 'dialog[open]' },
        },
      ],
      body: md`
        Being in a workspace is what lets somebody reach it. Only people already in the organization can
        be added, so invite them first (see **Members and invitations**).

        1. Open **Members** under **Workspace** in the side bar.
        2. Choose **Add member**.
        3. Find the person with **Search members…** and choose them.
        4. Pick their **Workspace role**, or leave **No role**. The line under the list says what the
           chosen role is for.
        5. Choose **Add** followed by their name.

        ![Adding someone to a workspace](shot:dialog)

        **Common questions**

        - *The list is empty.* It says why: the organization has nobody else yet, or everybody is already
          in this workspace.
        - *There is no Add member button.* Your role does not include adding people, or the workspace is
          archived.
      `,
    },
    {
      id: 'change-a-workspace-role',
      title: 'Change someone’s role in a workspace',
      features: [FEATURE.workspaceAssignRole],
      body: md`
        The **workspace role** says what a person may do inside this workspace: which sub-apps they open
        and what they can do in each. Each person holds **one** workspace role per workspace.

        1. Open the workspace's **Members**.
        2. Beside the person, choose the new role from the list, or **No workspace role** to take it away.

        It is saved at once. **What each role is for** opens a description of every role.

        Somebody with no workspace role is still in the workspace, and acts there through whatever their
        organization role allows.

        A person who works in two sub-apps needs one role that covers both. If no built-in role does,
        ask whoever manages roles (see **Roles**).
      `,
    },
    {
      id: 'remove-from-a-workspace',
      title: 'Take someone out of a workspace',
      features: [FEATURE.workspaceMembersRemove],
      body: md`
        1. Open the workspace's **Members**.
        2. Beside the person, choose **Remove**.

        They can no longer reach this workspace. They stay in the organization and in its other
        workspaces.
      `,
    },
  ],
};
