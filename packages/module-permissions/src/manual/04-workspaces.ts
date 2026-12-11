import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Workspaces: the organization's workspaces, adding one, a
 * workspace's Overview and its Settings, including the time zone every
 * sub-app's "today" follows, and archiving (#311).
 *
 * Words people see are quoted exactly as `organization-workspaces-page.tsx`,
 * `organization-sections.tsx` (`WorkspacesSection`), `workspace-new-page.tsx`,
 * `organization-workspace-page.tsx`, `organization-workspace-settings-page.tsx`
 * and `workspace-sections.tsx` (`WorkspaceSettings`) print them; change both
 * together.
 */
export const PERMISSIONS_WORKSPACES_SECTION: ManualSection = {
  id: 'workspaces',
  title: 'Workspaces',
  summary: 'The places your organization works in: adding one, its overview, its settings and time zone, archiving.',
  tutorials: [
    {
      id: 'see-workspaces',
      title: 'See the organization’s workspaces',
      features: [FEATURE.workspacesRead],
      screenshots: [
        {
          id: 'page',
          alt: 'The Workspaces page: the New workspace row and the table of workspaces.',
          path: '/organizations/:organizationId/workspaces',
        },
      ],
      body: md`
        A **workspace** is one place your organization works in: a branch, a shop, a counter. Its sub-apps,
        its people and their roles are its own.

        1. Open the organization's **Overview** and choose the **Workspaces** card.
        2. The table shows each **Workspace**, its **Key**, how many **Members** it has, how many of them
           are **With a role**, and its **Status**: **Live** or **Archived**.
        3. Double-click a workspace to open it.

        ![The Workspaces page](shot:page)

        Use **Search workspaces…** to find one by name.
      `,
    },
    {
      id: 'create-a-workspace',
      title: 'Add a workspace',
      features: [FEATURE.workspacesCreate],
      body: md`
        **The quick way**, on the **Workspaces** page:

        1. Type a short **key** (for example \`main\`) and the **Name** people will read.
        2. Choose **New workspace**.

        **With a description**: choose **New workspace** in the **workspace switcher** at the top of the
        side bar. Fill in **Key**, **Name** and, optionally, **Description**, then choose
        **Create workspace**.

        The key must be unique within your organization only. You are added to the new workspace as a
        member. **Nobody else can reach it until they are added too**: no organization role opens a
        workspace on its own. See **Workspace members**.

        **Common questions**

        - *It is refused because of a limit.* Your plan allows a set number of workspaces, and the
          message says so. Change plan on **Billing** to have more.
      `,
    },
    {
      id: 'workspace-overview',
      title: 'Use a workspace’s Overview',
      features: [FEATURE.workspaceRead],
      body: md`
        Open **Overview** under **Workspace** in the side bar.

        It shows the workspace's **Description**, the role **You are** … **in this workspace**, how many
        **Members** it has, and cards for its **Members** and **Settings** pages.

        *You hold no role in this workspace* means you are in it, and act there through your organization
        role.

        **Common questions**

        - *It says there is no workspace with that id, or I am not a member.* Membership is required to
          reach a workspace, and no role widens that. Ask somebody already inside to add you.
      `,
    },
    {
      id: 'workspace-settings',
      title: 'Change a workspace’s name, key, description or time zone',
      features: [FEATURE.workspacesUpdate],
      screenshots: [
        {
          id: 'page',
          alt: 'A workspace’s Settings: Key, Name, Description and Time zone, then Save changes.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/settings',
        },
      ],
      body: md`
        1. Open **Settings** under **Workspace** in the side bar.
        2. Under **Workspace**, change the **Key**, **Name**, **Description** or **Time zone**.
        3. Choose **Save changes**.

        ![A workspace's Settings](shot:page)

        **The time zone matters.** It decides what "today" means in every sub-app of this workspace: when
        a task is due, the queue's day, which day a sale belongs to, the times printed on receipts and
        reports. Everyone in the workspace sees the same day, wherever they are and whatever their own
        device is set to. Set it to where the workspace actually is.

        The key is unique within the organization and safe to change. A new workspace's description is
        its name until somebody writes one; left empty, it goes back to the name.

        Not seeing the form? Your role does not include changing workspaces.
      `,
    },
    {
      id: 'archive-a-workspace',
      title: 'Archive a workspace',
      features: [FEATURE.workspacesArchive],
      body: md`
        Archive a workspace your organization no longer uses: a branch that closed, a counter that went.

        1. Open the workspace's **Settings**.
        2. At the bottom, choose **Archive this workspace**.
        3. Confirm with **Archive**.

        Nobody can act inside it afterwards, and no role given in it applies. **Nothing is deleted**:
        there is no delete. Its members and their roles stay where they are, so past access stays
        readable, and it shows as **Archived** on the **Workspaces** page.
      `,
    },
  ],
};
