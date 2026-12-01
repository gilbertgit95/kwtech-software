import { crmNameKey } from './names.js';

/**
 * Searching contacts and companies: how a typed term becomes the conditions
 * the service sends, and how a page of results is resumed.
 */

/** Rows per page of a list or a search. */
export const CRM_PAGE_SIZE = 40;
export const CRM_PAGE_MAX = 100;
/** A term longer than this is cut: nobody types a paragraph into a search box. */
export const CRM_SEARCH_MAX = 80;

/**
 * Postgres treats `%` and `_` as wildcards inside `contains`, and Prisma
 * escapes nothing: without this, "100%" would match every name.
 */
export function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/gu, (character) => `\\${character}`);
}

/** The words of a term, as name keys: every one must appear in the name. */
export function crmSearchTokens(term: string): readonly string[] {
  const key = crmNameKey(term.slice(0, CRM_SEARCH_MAX));
  return key === '' ? [] : key.split(' ').slice(0, 6);
}

/** Where a page ended: the last row's name key and id, the list's order. */
export interface CrmCursor {
  nameKey: string;
  id: string;
}

/**
 * Opaque so a client cannot build one. Base64 of JSON rather than a signature:
 * it holds nothing secret, and the list it resumes is already the reader's.
 */
export function encodeCrmCursor(cursor: CrmCursor): string {
  return Buffer.from(JSON.stringify([cursor.nameKey, cursor.id])).toString('base64url');
}

/** A malformed cursor resumes from the START rather than failing: a stale one is not worth an error. */
export function decodeCrmCursor(raw: string | null | undefined): CrmCursor | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (!Array.isArray(parsed) || parsed.length !== 2) return null;
    const [nameKey, id] = parsed as unknown[];
    if (typeof nameKey !== 'string' || typeof id !== 'string' || !/^[\w-]{1,64}$/u.test(id)) return null;
    return { nameKey, id };
  } catch {
    return null;
  }
}

/** A page size the server will serve: the default when absent, never above the cap. */
export function crmPageSize(requested: number | null | undefined): number {
  if (!requested || !Number.isInteger(requested) || requested < 1) return CRM_PAGE_SIZE;
  return Math.min(requested, CRM_PAGE_MAX);
}
