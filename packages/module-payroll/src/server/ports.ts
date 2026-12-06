import type { ContactDirectory } from '@kwtech/module-kit';

/**
 * The questions payroll needs answered and cannot answer itself. Each is a
 * structural port the APP fills (a module may not import a module, PLAN §9),
 * and each absence has a documented MEANING rather than a crash — see the
 * tokens in `payroll.tokens.ts`.
 */

/**
 * The organization's CRM, for picking employees and their names today
 * (#283): module-kit's `ContactDirectory`, bound to the CRM by the app's one
 * adapter. Reached with payroll's own keys — no CRM key is needed.
 */
export type PayrollContactDirectory = ContactDirectory;

/**
 * WHO A CRM CONTACT IS (#284): the organization member it is linked to.
 * Answered by the CRM (`CrmDirectoryService`), which checks membership on
 * every read, so a person who left answers nothing.
 */
export interface PayrollPeople {
  /** The CURRENT member linked to each contact; a contact with no current member is left out. */
  linkedMembers(organizationId: string, contactIds: readonly string[]): Promise<ReadonlyMap<string, string>>;
  /** The contact a signed-in member is in this organization, or null. */
  contactForMember(organizationId: string, userId: string): Promise<{ contactId: string } | null>;
}

export interface PayrollMember {
  userId: string;
  displayName: string;
}

/** Names, for the history of a run. An id it does not know is left out ("a former member"). */
export interface PayrollMemberDirectory {
  describe(userIds: readonly string[]): Promise<readonly PayrollMember[]>;
}

/** The workspace's IANA time zone, or null when the app cannot say. */
export interface PayrollWorkspaceTimeZone {
  timeZoneOf(organizationId: string, workspaceId: string): Promise<string | null>;
}
