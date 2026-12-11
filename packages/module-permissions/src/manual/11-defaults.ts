import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Defaults: for the platform's staff, what every new
 * account, organization and workspace starts with (#311).
 *
 * Words people see are quoted exactly as `defaults-page.tsx` and the labels in
 * `src/defaults.ts` print them; change both together.
 */
export const PERMISSIONS_DEFAULTS_SECTION: ManualSection = {
  id: 'defaults',
  title: 'Defaults',
  summary: 'For the platform’s staff: the roles and plan a new account, organization or workspace starts with.',
  tutorials: [
    {
      id: 'see-defaults',
      title: 'See what new accounts, organizations and workspaces start with',
      features: [FEATURE.defaultsRead],
      body: md`
        Open **Defaults** under **Administration** in the side bar. Each line is one starting value, for
        example **Role for a new account**, **Role for an organization's founder**, **Plan for a new
        organization**, **Trial plan for a new organization**, **Length of the trial**, **How long an
        invitation stays valid** and **Role for a workspace's creator**.

        **Not set** means nothing is given at that moment. A line also says when the role or plan it
        names has been disabled or archived, so nothing is applied.
      `,
    },
    {
      id: 'change-a-default',
      title: 'Change a default',
      features: [FEATURE.defaultsManage],
      body: md`
        1. On **Defaults**, choose a new value in the line's list, or type a number and click away.
        2. It is saved at once.

        Nothing visibly changes: a default applies to what does not exist yet, so the effect arrives with
        the next sign-up, organization or workspace.

        ⚠ **Choosing a role here gives it away with no further check.** Giving a role by hand is refused
        when it carries rights you do not hold yourself; a role the platform gives on its own cannot be
        checked that way. Choose carefully.
      `,
    },
  ],
};
