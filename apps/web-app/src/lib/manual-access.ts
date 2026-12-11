import type { ManualAccess } from '@kwtech/module-kit';
import { cache } from 'react';

/** Past this the manual is shown without its notes rather than waiting on a slow API. */
const MANUAL_ACCESS_TIMEOUT_MS = 3000;

/**
 * The manual's "who can use it" answer (#309), from the API, or null when it
 * cannot be reached.
 *
 * Null is not "nobody may": the notes then say plainly that they could not be
 * loaded and what to do instead (`access-note-rules.ts`), and the tutorials
 * themselves still show. The manual must not break because the API is down:
 * it is what somebody reads when the app is not working for them.
 *
 * No session: the endpoint is public, and the manual is read signed out.
 */
export const getManualAccess = cache(async (): Promise<ManualAccess | null> => {
  const apiUrl = process.env.API_URL ?? 'http://localhost:8080/api/v1';
  try {
    const response = await fetch(`${apiUrl}/manual/access`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(MANUAL_ACCESS_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return (await response.json()) as ManualAccess;
  } catch {
    // Unreachable or too slow: the notes say so, the page still renders.
    return null;
  }
});
