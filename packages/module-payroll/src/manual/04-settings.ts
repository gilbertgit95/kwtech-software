import { type ManualSection, md } from '@kwtech/module-kit';
import { PAYROLL_FEATURE } from '../feature-keys.js';

/**
 * Payroll's Settings tab (#311). Shown only to somebody who may finalize, as
 * `payroll-app.tsx` decides; words as `settings-section.tsx` prints them.
 */
export const PAYROLL_SETTINGS_SECTION: ManualSection = {
  id: 'settings',
  title: 'Settings',
  summary: 'The day pay weeks start on, and what overtime pays.',
  tutorials: [
    {
      id: 'change-the-settings',
      title: 'Set the pay week and the overtime rate',
      features: [PAYROLL_FEATURE.finalize],
      screenshots: [
        {
          id: 'form',
          alt: 'The Payroll settings form: pay weeks start on, and overtime pays.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Payroll' } }, { click: { role: 'button', name: 'Settings' } }],
        },
      ],
      body: md`
        1. In Payroll, open **Settings**. Only people who may finalize payroll see it.
        2. **Pay weeks start on**: every weekly run covers seven days from this day.
        3. **Overtime pays (× the hourly rate)**: between ×1 and ×3. 1.25 is the usual rate for ordinary
           days.
        4. Choose **Save settings**.

        Draft runs use the new overtime rate after **Refresh rates** on the run. Finalized runs never change.
      `,
    },
  ],
};
