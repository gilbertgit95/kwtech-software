import { type ManualSection, md } from '@kwtech/module-kit';
import { NOTE_FEATURE } from '../feature-keys.js';

/**
 * Share: sharing a note with the workspace, writing in it together, and its
 * earlier versions (`components/note-page.tsx`, `components/problem-banner.tsx`).
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const NOTE_SHARE_SECTION: ManualSection = {
  id: 'share',
  title: 'Share',
  summary:
    'Sharing a note with everyone in the workspace, writing in it together, and going back to an earlier version.',
  tutorials: [
    {
      id: 'share-a-note',
      title: 'Share a note',
      features: [NOTE_FEATURE.write],
      body: md`
        On a note of yours, choose **Share**. Everyone in this workspace who uses Notes can then read it
        and edit it, and it appears under their **Shared** tab. The button then reads **Shared**.

        To make it private again, choose **Shared**, then **Stop sharing**. Everyone else loses it
        straight away, including anything they wrote in it.

        A note is shared with the whole workspace or with nobody: you cannot pick people.

        **Common questions**

        - *Can anyone see my private notes?* No. Nobody but you, whatever their role.
      `,
    },
    {
      id: 'write-together',
      title: 'Write in a note together',
      features: [NOTE_FEATURE.read, NOTE_FEATURE.write],
      body: md`
        Notes are live: a change somebody saves shows on everybody's screen without reloading. If the
        app says **Not live**, other people's changes show when you reopen Notes.

        If two people change the same note at once, the second to save is asked which to keep:
        **Keep mine as a copy**, **Use theirs** or **Overwrite theirs**. Nothing is lost until you
        choose.

        If a note you have open is deleted or stops being shared with you, the app says so. Anything you
        wrote since your last save is still there: **Keep mine as a copy** keeps it.
      `,
    },
    {
      id: 'earlier-versions',
      title: 'Go back to an earlier version',
      features: [NOTE_FEATURE.write],
      body: md`
        A shared note keeps a version whenever somebody saves over another person's writing.

        1. Open the shared note and choose **More actions** (the **…** button).
        2. Choose **Earlier versions**. Each shows who wrote it and when it was replaced, in the
           workspace's time zone.
        3. Choose **Restore this version** on the one you want, or **Back to the note**.
      `,
    },
  ],
};
