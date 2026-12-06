/**
 * What the host supplies, and what it may leave out. Every seam is a NAMED
 * PORT with a documented default (`payroll.tokens.ts`).
 */
export interface PayrollModuleOptions {
  /** The write client, which must expose `$transaction`. Structural, host-injected. */
  prismaWriteProvider?: unknown;
  /** A `PayrollContactDirectory`: the CRM. Unbound: nobody new can be added. */
  contactDirectoryProvider?: unknown;
  /** A `PayrollPeople`: who each contact is. ⚠ Unbound: no run can be finalized. */
  peopleProvider?: unknown;
  /** A `PayrollMemberDirectory`. Unbound: the history names nobody. */
  memberDirectoryProvider?: unknown;
  /** A `PayrollWorkspaceTimeZone`. Unbound: Asia/Manila. */
  workspaceTimeZoneProvider?: unknown;
  /** A `PayrollBooksLedger` (#288). Unbound: runs are paid with "Books not connected". */
  booksLedgerProvider?: unknown;
  /** A `PayrollWorkspaceDirectory` (#289). Unbound: "A workspace" on My payslips. */
  workspaceDirectoryProvider?: unknown;
  /** A `PayrollNotifier` (#289). Unbound: nobody is told a payslip is ready. */
  notifierProvider?: unknown;
  /** A `LimitChecker` for `payroll:employees`. Unbound: the declared default cap. */
  limitCheckerProvider?: unknown;
  /** The app's ONE pub/sub engine. ⚠ Unbound: not live. */
  pubsubProvider?: unknown;
  /** Modules the host wants visible inside this one's injector (the CRM, for the people port). */
  imports?: unknown[];
  /** Which transports to publish. GraphQL only. */
  expose?: { graphql?: boolean };
  /** Principal → `userId`. The module never learns what a session is. */
  resolveActorId?: (request: unknown) => string | undefined;
}
