import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → All organizations: the platform staff's view of every
 * organization, and helping one from the inside (#311).
 *
 * The platform's twin of the organization's own pages: the same members,
 * invitations and workspaces sections, about any organization instead of
 * one's own.
 *
 * Words people see are quoted exactly as `organizations-page.tsx`,
 * `organization-detail-page.tsx` and `workspace-detail-page.tsx` print them;
 * change both together.
 */
export const PERMISSIONS_PLATFORM_ORGANIZATIONS_SECTION: ManualSection = {
  id: 'platform-organizations',
  title: 'All organizations',
  summary: 'For the platform’s staff: every organization on the app, its people, workspaces and plan.',
  tutorials: [
    {
      id: 'browse-organizations',
      title: 'Find and open any organization',
      features: [FEATURE.organizationsRead],
      body: md`
        1. Open **Organizations** under **Administration** in the side bar.
        2. The table lists every organization on the platform, with its **Key**, **Members**,
           **Workspaces** and **Plan**. Use **Search organizations…** to find one.
        3. Double-click an organization to manage it.

        Its page shows its plan at the top (**Plan:** and when it **Renews**), then its **Members**,
        **Invitations** and **Workspaces**, working as they do on the organization's own pages (see
        **Members and invitations** and **Workspaces**). Double-click a workspace to see its settings
        and members.

        **New organization** on this page makes an organization in which you become the first member.
      `,
    },
    {
      id: 'rename-any-organization',
      title: 'Rename an organization',
      features: [FEATURE.organizationsManage],
      body: md`
        1. Open the organization from **Organizations** under **Administration**.
        2. Under **Organization**, change its **Name**, **Key** or **Description**.
        3. Choose **Save changes**.

        This changes the organization for everybody in it. The organization's own people change these
        on their **Settings** page instead (see **Organization settings**).
      `,
    },
    {
      id: 'support-access',
      title: 'Help an organization from the inside',
      features: [FEATURE.platformSupportAccess],
      body: md`
        Support staff can open any organization, and its workspaces, without being a member of it, to
        help its people. The organization switcher then names the organization you are looking at.

        Nothing you do there makes you a member: a workspace you create for them does not add you to it,
        and the organization's plan does not limit what you can do, so you can help one whose plan has
        lapsed.
      `,
    },
  ],
};
