import { type ManualSection, md } from '@kwtech/module-kit';
import { NOTE_FEATURE } from '../feature-keys.js';

/**
 * New note: writing, reading and finding notes (`note-app.tsx`,
 * `components/note-page.tsx`, `components/note-index.tsx`).
 *
 * FIRST, because the pictures run in book order in one session: the note
 * written here ("Opening checklist") is the one the later picture shows.
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const NOTE_NEW_NOTE_SECTION: ManualSection = {
  id: 'new-note',
  title: 'New note',
  summary: 'Writing a note in Markdown, reading it, and finding it again.',
  tutorials: [
    {
      id: 'write-a-note',
      title: 'Write a note',
      features: [NOTE_FEATURE.write],
      screenshots: [
        {
          id: 'note',
          alt: 'A note called Opening checklist, with a heading and a list, beside the notes list.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Notes' } },
            { click: { role: 'button', name: 'New note' } },
            { fill: { role: 'textbox', name: 'Title' }, value: 'Opening checklist' },
            {
              fill: { role: 'textbox', name: 'Note' },
              value: '## Before we open\n\n- Count the cash drawer\n- **Switch on** the queue TV\n- Unlock the door',
            },
            { click: { role: 'button', name: 'Done' } },
            { waitFor: { role: 'heading', name: 'Opening checklist' } },
          ],
        },
      ],
      body: md`
        1. Open **Notes** on the Apps page.
        2. Choose **New note**. A new note opens, ready to write in.
        3. Type a title (or leave it: the first line then names the note) and the note itself.
        4. Optionally, at the bottom, type tags in **Tags, with commas**, and choose a colour from the
           dots.
        5. Choose **Done**.

        The note saves by itself as you write; the bottom of the page says **Saving…**, **Not saved yet**
        or **Saved**. A new note is private: only you can see it until you [share it](/manual/notes/share).

        ![A note, saved and open for reading](shot:note)

        **Markdown** makes the text tidy when the note is read: \`# Heading\`, \`- \` for a list item,
        \`**bold**\`, \`*italic*\`.

        **Common questions**

        - *It says somebody changed this note while I was editing it.* Nothing is lost. **Keep mine as a
          copy** saves yours as a new note; **Use theirs** takes theirs; **Overwrite theirs** saves yours
          over it.
      `,
    },
    {
      id: 'read-and-edit',
      title: 'Read and change a note',
      features: [NOTE_FEATURE.read, NOTE_FEATURE.write],
      body: md`
        Choose a note in the list. It opens to be read, with the Markdown laid out. To change it, choose
        **Edit**, make the changes, then **Done**.

        Notes opens the first note in your list when it starts. The bar between the list and the note
        (**Hide the notes list** / **Show the notes list**) folds the list away; with it folded, the
        arrows at the bottom turn to the **Previous note** and **Next note**.

        If you see no **Edit** button, the note is in the trash, or your role or your organization's plan
        lets you read notes but not write them.
      `,
    },
    {
      id: 'find-a-note',
      title: 'Find, pin and order your notes',
      features: [NOTE_FEATURE.read],
      body: md`
        - The tabs at the top: **All**, **Mine**, **Shared** (shared with the workspace) and **Trash**.
        - **Search…** finds notes by their words; **All tags** shows only the notes with one tag.
        - The pin button on a note (**Pin to top**) keeps it at the top of your list. **Unpin** takes it
          off.
        - Drag notes in the list to put them in your own order, or press **Ctrl+Shift** and an arrow key.

        Pins and order are yours alone: nobody else's list moves. New notes, and notes just shared with
        you, appear at the top.
      `,
    },
  ],
};
