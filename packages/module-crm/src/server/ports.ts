import type { ContactRelinker } from '@kwtech/module-kit';
import type { CrmChangeEvent } from '../domain/events.js';

/**
 * The questions this module needs answered and cannot answer itself. Names
 * belong to `module-auth`, and a module may not import a module (PLAN §9).
 */

export interface CrmPerson {
  userId: string;
  displayName: string;
}

/**
 * Account names for the change log ("Renamed by Ana"). Every reader is a
 * signed-in member holding `crm:manage`.
 *
 * UNBOUND means no names: the log says "a member". An id it does not know is
 * left out of the answer.
 */
export interface CrmPeopleDirectory {
  describe(userIds: readonly string[]): Promise<readonly CrmPerson[]>;
}

/**
 * Told after every CRM change commits, so the OTHER apps' open screens re-read
 * the names they show (#252: a rename reaches an open POS list at once). The
 * app's adapter relays it as each app's own event; the CRM never learns who
 * listens.
 *
 * UNBOUND means the other apps are not told: they show a rename the next time
 * they read. A listener that throws is logged and never fails the write.
 */
export interface CrmChangeListener {
  crmChanged(event: CrmChangeEvent): Promise<void>;
}

/**
 * The apps that link contacts — the POS, the books, booking, stock — each
 * moving its links from a merged contact to the kept one (#256). module-kit's
 * `ContactRelinker`; the app binds the list (`apps/web-server/src/crm/relinkers.ts`).
 *
 * UNBOUND (or empty) means only the CRM's own part of a merge happens: the
 * apps' records keep naming the merged contact, which still reads as the
 * kept one (`mergedIntoId`), so nothing shows wrong — the links are just not
 * moved yet. A merge is marked complete once every bound app is done.
 */
export type CrmRelinker = ContactRelinker;
