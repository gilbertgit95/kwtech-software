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

/** An organization member as the link picker and a contact's page show them (#284). */
export interface CrmMember {
  userId: string;
  displayName: string;
  /** Their sign-in e-mail, so two members with one name read apart; null if the account has none. */
  email: string | null;
}

/**
 * The organization's MEMBERS (#284): who may be linked to a contact, and
 * whether a linked account is still a member. Memberships belong to
 * `module-permissions` and names to `module-auth`, which the CRM may not read
 * (PLAN §9).
 *
 * ⚠ UNBOUND means NOBODY CAN BE LINKED (`members_unavailable`), and every
 * existing link reads as `unknown` — which every app treats as not linked.
 * Never "anybody is a member".
 */
export interface CrmMemberDirectory {
  /** CURRENT members whose name or e-mail contains `term` ('' for the first ones), at most `limit`. */
  search(organizationId: string, term: string, limit: number): Promise<readonly CrmMember[]>;
  /**
   * These accounts, each with whether it is a CURRENT member of the
   * organization. An id it cannot find at all is left out (read as a former member).
   */
  describe(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyArray<CrmMember & { isMember: boolean }>>;
}

/** Told to a member when their account is linked to a contact, or unlinked (#284). Ids and the contact's name only. */
export interface CrmMemberLinkNotice {
  organizationId: string;
  /** The workspace it was done from, for the notification's button. */
  workspaceId: string;
  userId: string;
  contactId: string;
  contactName: string;
  linked: boolean;
  actorId: string;
}

/**
 * Tells a member their account was linked to a CRM contact, or unlinked
 * (#284): being linked decides what other apps show them as their own (their
 * payslips, #283), so it is never done behind their back. Called AFTER the
 * commit; a failure is logged and never fails the link.
 *
 * UNBOUND means nobody is told; linking still works and is in the change log.
 */
export interface CrmNotifier {
  memberLinkChanged(notice: CrmMemberLinkNotice): Promise<void>;
}
