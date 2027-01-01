import { createBackupDownloadRouteHandlers } from '@kwtech/module-backup/next';

/**
 * Where the browser downloads a database backup (the Backups page), with the
 * one-time ticket `issueBackupDownload` gave it in `?ticket=`. Passed on from
 * the API as a stream, always as an attachment.
 *
 * ⚠ NO SESSION HERE: the ticket is the authorisation. `src/proxy.ts` is kept
 * off `/api/backups`.
 */
export const { GET } = createBackupDownloadRouteHandlers();
