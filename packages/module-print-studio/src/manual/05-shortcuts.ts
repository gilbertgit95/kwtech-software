import { type ManualSection, md } from '@kwtech/module-kit';
import { STUDIO_FEATURE } from '../feature-keys.js';

/** The Print studio's Shortcuts tab (#311). Words as `shortcuts-section.tsx` prints them. */
export const STUDIO_SHORTCUTS_SECTION: ManualSection = {
  id: 'shortcuts',
  title: 'Shortcuts',
  summary: 'The keys that work in the print studio, and changing them for the workspace.',
  tutorials: [
    {
      id: 'see-the-keys',
      title: 'See the shortcut keys',
      features: [STUDIO_FEATURE.read],
      screenshots: [
        {
          id: 'tab',
          alt: 'The Shortcuts tab, listing the shortcut keys.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Print Studio' } }, { click: { role: 'button', name: 'Shortcuts' } }],
        },
      ],
      body: md`
        Open **Shortcuts** in Print Studio to see which key does what.

        Under **Always the same**: the arrow keys move the selected photo or cell, further with Shift, and Esc
        lets go of the selection. These cannot be changed, so there is always a way to move something and a
        way out.
      `,
    },
    {
      id: 'change-the-keys',
      title: 'Change the shortcut keys',
      features: [STUDIO_FEATURE.manageSettings],
      body: md`
        The keys are the same for everybody in the workspace.

        1. Open **Shortcuts**.
        2. Press a key's button, then the key you want.
        3. Choose **Save keys**.

        **Use the defaults** puts every key back as it came.
      `,
    },
  ],
};
