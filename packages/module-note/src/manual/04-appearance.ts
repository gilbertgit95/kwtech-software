import { type ManualSection, md } from '@kwtech/module-kit';
import { NOTE_FEATURE } from '../feature-keys.js';

/**
 * Appearance: the viewer's own look, font and starting colour
 * (`components/appearance-menu.tsx`).
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const NOTE_APPEARANCE_SECTION: ManualSection = {
  id: 'appearance',
  title: 'Appearance',
  summary: 'How notes look to you: a notebook, paper or sticky notes, the handwriting, and the colour of new notes.',
  tutorials: [
    {
      id: 'choose-a-look',
      title: 'Choose how your notes look',
      features: [NOTE_FEATURE.read],
      screenshots: [
        {
          id: 'menu',
          alt: 'The Appearance menu, open: Look, Font, and New notes start in.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Notes' } }, { click: { role: 'button', name: 'Appearance' } }],
        },
      ],
      body: md`
        Choose **Appearance** at the top of Notes.

        - **Look**: **Notebook**, **Plain**, **Paper**, **Sticky notes** or **Grid**.
        - **Font**: **Handwritten**, **Script**, **Sans**, **Serif** or **Mono**.
        - **New notes start in**: the colour a new note starts with. A note's own colour is changed with
          the dots at its bottom while you edit it.

        ![The Appearance menu](shot:menu)

        A choice applies at once and is saved for you. It changes only what you see: everybody reads
        every note, shared ones too, in their own look.
      `,
    },
  ],
};
