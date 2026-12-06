/**
 * Injection tokens, in their own file so nothing has to import a Nest module
 * to name one. Strings rather than symbols, matching every module here.
 */

/** The WRITE client, which must expose `$transaction`. Host-injected; this module opens no connection. */
export const PAYROLL_PRISMA_WRITE = 'kwtech:payroll-prisma-write';

export const PAYROLL_OPTIONS = 'kwtech:payroll-options';

/**
 * A `PayrollContactDirectory`: the CRM, for picking employees and their names
 * today. Unbound: nobody new can be added, and names show as saved.
 */
export const PAYROLL_CONTACT_DIRECTORY = 'kwtech:payroll-contact-directory';

/**
 * A `PayrollPeople`: which organization member each CRM contact is (#284).
 *
 * ⚠ UNBOUND MEANS A RUN CANNOT BE FINALIZED. A payslip records the member
 * linked when its run is finalized (#283), and "nobody" recorded because the
 * question could not be asked would hide that person's payslips from them
 * for good. Changing your own payslip is not flagged either.
 */
export const PAYROLL_PEOPLE = 'kwtech:payroll-people';

/** A `PayrollMemberDirectory`. Unbound: the history says "a team member". */
export const PAYROLL_MEMBER_DIRECTORY = 'kwtech:payroll-member-directory';

/** A `PayrollWorkspaceTimeZone`. Unbound means `DEFAULT_TIME_ZONE` (Asia/Manila), never UTC. */
export const PAYROLL_WORKSPACE_TIME_ZONE = 'kwtech:payroll-workspace-time-zone';

/**
 * The plan's cap on employees, a `LimitChecker`. ⚠ Unbound means the declared
 * default (`PAYROLL_LIMIT_REGISTRY`), never unlimited: an unset cap is a floor.
 */
export const PAYROLL_LIMIT_CHECKER = 'kwtech:payroll-limit-checker';

/**
 * The pub/sub engine. Unbound means NOT LIVE: every write works, and an open
 * screen sees somebody else's change when it reads again. Bind the app's ONE
 * engine, never a fresh one.
 */
export const PAYROLL_PUBSUB = 'kwtech:payroll-pubsub';

/**
 * A `PayrollBooksLedger` (#288). ⚠ UNBOUND MEANS NO BOOKS: a run is still
 * marked paid — paying people never waits on the books — and reads "Books not
 * connected"; "Post to books" records it once the app binds them.
 */
export const PAYROLL_BOOKS_LEDGER = 'kwtech:payroll-books-ledger';

/** A `PayrollWorkspaceDirectory` (#289). Unbound: "My payslips" says "A workspace" for each. */
export const PAYROLL_WORKSPACE_DIRECTORY = 'kwtech:payroll-workspace-directory';

/**
 * A `PayrollNotifier` (#289). Unbound: nobody is told their payslip is ready —
 * paying works the same, and "My payslips" shows it all the same.
 */
export const PAYROLL_NOTIFIER = 'kwtech:payroll-notifier';
