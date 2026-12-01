import type { CrmSubject } from '../types.js';

/**
 * What travels on the CRM's live stream, and who may hear it.
 *
 * ⚠ IDS, NEVER CONTENT: no names, no phones. A screen hearing an event reads
 * again through the guarded query, so a filtering mistake can at worst say an
 * id changed, never whose number it is.
 */
export interface CrmChangeEvent {
  organizationId: string;
  subject: CrmSubject;
  id: string;
  /** The contact and company the change concerns, so a screen showing one of them knows to read again. */
  contactId: string | null;
  companyId: string | null;
  actorId: string;
}

/** The one trigger, for every organization. Each event carries its organization and every subscriber filters. */
export const CRM_EVENT = {
  changed: 'crm.changed',
} as const;

/**
 * ⚠ ORGANIZATION, NOT WORKSPACE: the records are the organization's, so a
 * change made from one workspace reaches CRM screens open in all of its
 * workspaces. Never another organization's.
 */
export function crmEventReaches(event: Pick<CrmChangeEvent, 'organizationId'>, organizationId: string): boolean {
  return event.organizationId === organizationId;
}
