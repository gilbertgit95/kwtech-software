import { BooksEntryService, BooksWriteError } from '@kwtech/module-basic-bookkeeping/server';
import type { PayrollBooksLedger, PayrollBooksOutcome } from '@kwtech/module-payroll/server';

type Scope = { organizationId: string; workspaceId: string };

/**
 * A paid pay run in the books (#288): one `payroll` entry keyed by the run's
 * id, through the books' own service. A books refusal comes back as a
 * sentence, never thrown — `closed` when profit was already shared through
 * that day, so Payroll can offer the first open day.
 *
 * Payroll is sold on Pro and Custom, which both include the books, so the
 * workspace always has them where payroll is reachable.
 */
export class PayrollBooksLedgerAdapter implements PayrollBooksLedger {
  constructor(private readonly books: BooksEntryService) {}

  async record(
    scope: Scope,
    actorId: string,
    entry: { clientId: string; amount: number; place: string; day: string; description: string },
    now: Date,
  ): Promise<PayrollBooksOutcome> {
    try {
      await this.books.recordPayroll(scope, actorId, entry, now);
      return { ok: true };
    } catch (error) {
      return refused(error);
    }
  }

  async void(scope: Scope, actorId: string, clientId: string, reason: string): Promise<PayrollBooksOutcome> {
    try {
      await this.books.voidPayroll(scope, actorId, clientId, reason);
      return { ok: true };
    } catch (error) {
      return refused(error);
    }
  }

  firstOpenDay(scope: Scope): Promise<string | null> {
    return this.books.firstOpenDay(scope);
  }
}

/** A books refusal as Payroll's outcome. Anything else is a fault, and rethrown for Payroll to log. */
function refused(error: unknown): PayrollBooksOutcome {
  if (!(error instanceof BooksWriteError)) throw error;
  return { ok: false, closed: error.reason === 'day_shared', message: `${error.message}.` };
}
