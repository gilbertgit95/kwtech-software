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

/** What the books said to a pay run: done, or why not — and whether it was because the day is closed. */
export type PayrollBooksOutcome = { ok: true } | { ok: false; closed: boolean; message: string };

/**
 * THE BOOKS, for paid runs (#288): one `payroll` entry a run, keyed by the
 * run's id so a retry records nothing new. Answered by `module-basic-
 * bookkeeping` through the app's adapter.
 */
export interface PayrollBooksLedger {
  /** Records the run's net total as paid. Never throws for a refusal: says it. */
  record(
    scope: { organizationId: string; workspaceId: string },
    actorId: string,
    entry: { clientId: string; amount: number; place: string; day: string; description: string },
    now: Date,
  ): Promise<PayrollBooksOutcome>;
  /** Voids the run's entry; ok when there is none left to void. */
  void(
    scope: { organizationId: string; workspaceId: string },
    actorId: string,
    clientId: string,
    reason: string,
  ): Promise<PayrollBooksOutcome>;
  /** The first day the books take an expense on; null: any day. */
  firstOpenDay(scope: { organizationId: string; workspaceId: string }): Promise<string | null>;
}

/** Workspace names, for "My payslips" across the organization (#289). An id it does not know is left out. */
export interface PayrollWorkspaceDirectory {
  namesOf(organizationId: string, workspaceIds: readonly string[]): Promise<ReadonlyMap<string, string>>;
}

/** A run was paid: its payslips are ready for the members they were recorded for (#289). */
export interface PayrollPayslipsPaidNotice {
  organizationId: string;
  workspaceId: string;
  runId: string;
  /** The members recorded on the run's payslips, each once. Never empty. */
  recipientIds: readonly string[];
  periodFrom: string;
  periodTo: string;
}

/** Telling people about payroll events, in payroll's words. The app speaks them as notifications. */
export interface PayrollNotifier {
  payslipsPaid(notice: PayrollPayslipsPaidNotice): Promise<void>;
}
