import type { CrmMemberLinkState, CrmRefusal } from '../types.js';

/**
 * THE ONE LINK BETWEEN A CRM CONTACT AND AN APP ACCOUNT (#284, for #283).
 *
 * Every app refers to people through the CRM (decided 2026-12-06), so "which
 * contact is this signed-in person" has ONE answer, kept here, and no app
 * keeps a `userId` link of its own. The rules, pure:
 *
 * - **Set only with `crm:link_members`**, an ORGANIZATION-level key (the
 *   binding is the guard). Ordinary CRM editing cannot, so a workspace admin
 *   of one branch cannot link themselves to an employee of another and read
 *   that person's payslips.
 * - **One-to-one in an organization**: `@@unique([organizationId, userId])`
 *   says a member has one contact; a contact column says a contact has one
 *   member.
 * - **Membership is asked on every read.** A member who leaves keeps the link
 *   (their history still says who they were) but it does nothing: every app
 *   reads a `former_member` — and an `unknown` — as NOT linked.
 * - **The link grants nothing by itself.** Every app still checks its own keys.
 */

/** The contact as linking needs it. */
export interface CrmLinkTarget {
  archivedAt: Date | null;
  mergedIntoId: string | null;
  userId: string | null;
}

/**
 * May this contact be linked to this account? `isMember` is the membership
 * port's answer: true, false, or null when the port is unbound.
 * `linkedElsewhere` is true when the member is already some OTHER contact's.
 */
export function checkCrmMemberLink(
  contact: CrmLinkTarget,
  userId: string,
  isMember: boolean | null,
  linkedElsewhere: boolean,
): CrmRefusal | null {
  if (contact.mergedIntoId !== null) return 'already_merged';
  if (contact.archivedAt !== null) return 'archived';
  // Linking the same account again is a no-op, decided by the caller before asking.
  if (contact.userId !== null && contact.userId !== userId) return 'contact_already_linked';
  // ⚠ Fail closed: an unbound membership port links nobody, rather than trusting any id sent.
  if (isMember === null) return 'members_unavailable';
  if (!isMember) return 'not_a_member';
  if (linkedElsewhere) return 'member_already_linked';
  return null;
}

/** What a read shows for a linked contact, from the membership port's answer (null: unbound). */
export function crmMemberLinkState(isMember: boolean | null): CrmMemberLinkState {
  if (isMember === null) return 'unknown';
  return isMember ? 'member' : 'former_member';
}

/**
 * True only for a link every app may act on: a CURRENT member. A former
 * member and an unknown answer both read as not linked — fail closed.
 */
export function isCrmLinkActive(state: CrmMemberLinkState): boolean {
  return state === 'member';
}

/** What a merge does with the two contacts' account links (#256 × #284). */
export type CrmMergeLinkPlan =
  /** Neither is linked, or only the kept one: nothing moves. */
  | { kind: 'keep' }
  /** Only the merged one is linked: its link moves to the kept one. */
  | { kind: 'move'; userId: string }
  /** Both are linked to DIFFERENT accounts: two people, so the merge is refused. */
  | { kind: 'refuse' };

export function planCrmMergeLink(keptUserId: string | null, mergedUserId: string | null): CrmMergeLinkPlan {
  if (mergedUserId === null || mergedUserId === keptUserId) return { kind: 'keep' };
  if (keptUserId === null) return { kind: 'move', userId: mergedUserId };
  return { kind: 'refuse' };
}
