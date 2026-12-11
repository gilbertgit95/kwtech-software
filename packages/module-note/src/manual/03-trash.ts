import { type ManualSection, md } from '@kwtech/module-kit';
import { NOTE_FEATURE } from '../feature-keys.js';

/**
 * Trash: binning a note, restoring it, deleting it forever, and the privileged
 * right to do so to other people's SHARED notes (`components/note-page.tsx`).
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const NOTE_TRASH_SECTION: ManualSection = {
  id: 'trash',
  title: 'Trash',
  summary: 'Throwing a note away, getting it back, and deleting it for good.',
  tutorials: [
    {
      id: 'trash-a-note',
      title: 'Throw away a note, and get it back',
      features: [NOTE_FEATURE.write],
      body: md`
        1. Open the note and choose **More actions** (the **…** button).
        2. Choose **Move to trash**.

        The note moves to the **Trash** tab, where it can be read but not changed. To get it back, open
        it there and choose **Restore** in **More actions**.

        **Delete forever**, also in **More actions** in the trash, deletes the note and its earlier
        versions. It cannot be brought back.

        **Common questions**

        - *I deleted notes, but I still cannot make new ones.* Notes in the trash still count towards how
          many you may keep. Delete them forever to make room.
      `,
    },
    {
      id: 'other-peoples-notes',
      title: "Throw away other people's shared notes",
      features: [NOTE_FEATURE.manageAll],
      body: md`
        You can throw away your own notes. People whose role allows it can also move to the trash,
        restore and delete forever the notes **other people** shared with the workspace, the same way,
        from **More actions**.

        Nobody can do that to somebody else's private note, because nobody else can see it.
      `,
    },
  ],
};
