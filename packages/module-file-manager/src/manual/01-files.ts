import { type ManualSection, md } from '@kwtech/module-kit';
import { FILE_FEATURE } from '../feature-keys.js';

/**
 * Files: the one screen of the files sub-app (#138, #311). Uploading, who
 * can see a file, downloading, deleting, and the nightly clean-up.
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`file-app.tsx`, `components/upload-panel.tsx`, `components/sharing-fields.tsx`,
 * `components/file-row.tsx`, `components/file-toolbar.tsx`,
 * `components/storage-summary.tsx`, `view/files-view.ts`); change both together.
 *
 * ⚠ The clean-up time (10 PM, `FILE_CLEANUP_TIME`) and its day are the
 * WORKSPACE's, and the text says so: somebody reading in another zone would
 * otherwise expect it at their own 10 PM.
 */
export const FILE_FILES_SECTION: ManualSection = {
  id: 'files',
  title: 'Files',
  summary: 'Uploading a file, choosing who can see it, downloading it, and when it is deleted.',
  tutorials: [
    {
      id: 'open-files',
      title: 'Open Files and find a file',
      features: [FILE_FEATURE.read],
      screenshots: [
        {
          id: 'page',
          alt: 'Files on the Apps page: the storage meter, the nightly clean-up, the search box and an empty list.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Files' } }],
        },
      ],
      body: md`
        Files is for passing files around the workspace: a photo to print, a document for a colleague.
        **Files are temporary.** Every night they are cleaned up, so keep nothing here you need later.

        1. Open the **Apps** page of your workspace and choose the **Files** tab.
        2. Use **All**, **Mine** or **Shared with me** to narrow the list, or type in the search box.
           It finds files by name or by the person who uploaded them.

        ![The Files screen](shot:page)

        Each file shows **Who can see it**, its **Size**, and when it will be **Deleted**, for example
        "Deleted tonight at 10:00 PM" or "Deleted tomorrow at 10:00 PM". The top of the page shows how
        much of the workspace's room is used, and when the **Nightly clean-up** runs.

        **Common questions**

        - *Whose 10 PM?* The workspace's. Every day and time in Files follows the workspace's time
          zone, not your device's.
        - *It says "Not live".* Other people's uploads show when the list is read again. Reload the
          page.
      `,
    },
    {
      id: 'upload-a-file',
      title: 'Upload a file and choose who can see it',
      features: [FILE_FEATURE.write],
      screenshots: [
        {
          id: 'panel',
          alt: 'The Upload a file panel: the space to choose a file, and the three choices under Who can see it.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Files' } }, { click: { role: 'button', name: 'Upload' } }],
        },
      ],
      body: md`
        1. Choose **Upload**. The **Upload a file** panel opens.
        2. Choose **Choose a file** and pick it. On a computer you can also drop a file anywhere on
           Files.
        3. Under **Who can see it**, choose one:
           - **Only me**: nobody else can see it.
           - **Everyone here**: everybody in this workspace who can open Files.
           - **Chosen people**: only the people you pick. Choose each person's name; choose it again to
             take them off.
        4. Choose **Upload** and wait for it to reach 100%.

        ![The Upload a file panel](shot:panel)

        **Common questions**

        - *"Chosen people" is not offered.* Nobody else in this workspace can open Files yet, so a file
          is yours alone or everyone's here.
        - *It says "Only … of room is left here".* The workspace's files together have a size limit,
          and so does each file. Delete a file, or wait for tonight's clean-up.
      `,
    },
    {
      id: 'download-a-file',
      title: 'Download a file',
      features: [FILE_FEATURE.read],
      body: md`
        Choose **Download** on the file's row. On a narrow screen it is the download button alone.
        The file is saved by your browser, as any download is.

        You can download your own files and every file shared with you, until the clean-up deletes it.
      `,
    },
    {
      id: 'share-or-delete-your-file',
      title: 'Change who can see your file, or delete it',
      features: [FILE_FEATURE.write],
      body: md`
        Only the person who uploaded a file can change or delete it.

        **To change who can see it:**

        1. Choose the **⋮** button at the end of its row, then **Share…**.
        2. Choose **Only me**, **Everyone here** or **Chosen people**.
        3. Choose **Save sharing**.

        **To delete it now:** choose **⋮**, then **Delete**, and confirm with **Delete file**. It is
        gone for everybody it was shared with. This cannot be undone.
      `,
    },
    {
      id: 'how-long-files-are-kept',
      title: 'Choose how long files are kept',
      features: [FILE_FEATURE.manage],
      body: md`
        Every night at 10 PM, in the workspace's time zone, the clean-up deletes the files older than
        the workspace keeps them. A new workspace keeps them for 24 hours.

        1. Choose **Settings** at the top of Files.
        2. Under **File settings**, type the hours in **Keep files for (hours)**: from 1 to 168 (a
           week).
        3. Choose **Save**.

        The change applies to every file here, from tonight.
      `,
    },
  ],
};
