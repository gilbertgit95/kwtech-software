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
