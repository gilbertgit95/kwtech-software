import { type ManualSection, md } from '@kwtech/module-kit';
import { BACKUP_FEATURE } from '../feature-keys.js';

/**
 * Administration → Backups: the super admin's Server → Backups page and the
 * daily 9 PM backup (#311).
 *
 * ⚠ NOT PICTURED. The page is app level and the screenshots are taken as the
 * demo organization's owner, who is not a super admin and would be refused.
 *
 * Words people see are quoted exactly as `src/react/pages/backups-page.tsx`
 * and `src/domain/labels.ts` print them; change both together.
 */
export const BACKUP_BACKUPS_SECTION: ManualSection = {
  id: 'backups',
  title: 'Backups',
  summary: 'Full copies of the database: the daily backup, backing up now, downloading, and restoring.',
  tutorials: [
    {
      id: 'see-the-backups',
      title: 'See the backups and the daily backup',
      features: [BACKUP_FEATURE.read],
      body: md`
        This page is for whoever looks after the app’s server, usually a super admin. A backup is a full
        copy of the whole database: every organization’s data, and everybody’s password hashes.

        1. Open **Backups** in the side bar, under **Server**.
        2. The line at the top says how many backups are kept (for example **12 of 30 kept.**) and their
           size in all. When the folder is full, the next backup deletes the oldest.
        3. Each backup shows its file name, when it was made, its size and its kind: **Daily**,
           **Manual** or **Before a restore**.

        **A backup is made every day at 9:00 PM**, in the time zone the page names beside it (the
        server’s backup time zone, not a workspace’s). It is a background process: to change its time or
        pause it, follow **Change or pause it on the Processes page** (see
        [Background jobs](/manual/administration/background-jobs)). A paused daily backup still reads
        “every day at 9:00 PM” here; the Processes page is where its state is.

        No backups yet? The page says **No backups yet.**
      `,
    },
    {
      id: 'back-up-now',
      title: 'Back up now',
      features: [BACKUP_FEATURE.create],
      body: md`
        Before a big change (an update, a restore, a clean-up), make a copy first.

        1. On **Backups**, choose **Back up now**. It reads **Backing up…** while it works, usually a few
           seconds.
        2. **Backed up.** appears, and the new backup is at the top of the list, as **Manual**.

        Only one backup or restore runs at a time. *A backup or restore is already running. Wait for it
        to finish.* means exactly that.
      `,
    },
    {
      id: 'download-a-backup',
      title: 'Download a backup',
      features: [BACKUP_FEATURE.download],
      body: md`
        1. Choose **Download** beside the backup. The browser saves the file.

        ⚠ **A downloaded backup holds every row of the database, password hashes included.** Keep it
        private: an encrypted drive or a locked place, never a shared folder or an email.

        The download link lasts a minute and works once. *That download link has expired.* means: start
        the download again from the Backups page.
      `,
    },
    {
      id: 'delete-a-backup',
      title: 'Delete a backup',
      features: [BACKUP_FEATURE.delete],
      body: md`
        1. Choose the bin button beside the backup.
        2. Confirm with **Delete backup**.

        It is deleted from the server’s backup folder and **cannot be brought back**. You seldom need to:
        the oldest backups past the number kept are deleted on their own.
      `,
    },
    {
      id: 'restore-a-backup',
      title: 'Restore the database from a backup',
      features: [BACKUP_FEATURE.restore],
      body: md`
        ⚠ **Restoring replaces the whole database**, every organization’s, with the backup. Everything
        since it was made is lost, and everybody is signed out.

        1. Choose **Restore** beside the backup.
        2. Read what happens, in order:
           - a safety backup of the database as it is now is made first: that is the way back;
           - while it restores, nobody can use the app (usually under a minute);
           - everybody is signed out, you included.
        3. Type the database’s name where it says **Type … to confirm**, and **Your password**.
        4. Choose **Restore and sign everybody out**.

        When it is done the sign-in page opens. Restored the wrong one? The **Before a restore** backup made
        in step 2 is the database as it was: restore that.

        **Or restore from the command line on the server** shows the command for whoever has the server’s
        terminal. Stop the app first when restoring that way.
      `,
    },
  ],
};
