import type { PayrollBasis, PayrollBooksState, PayrollFrequency, PayrollLineKind, PayrollRunStatus } from '../types.js';

/**
 * The slice of a Prisma client payroll uses — declared STRUCTURALLY, never
 * imported from a generated one. The app's `satisfies-modules.ts` proves its
 * client fits, at compile time.
 *
 * ⚠ EVERY LOOKUP BY ID NAMES ITS WORKSPACE AND ORGANIZATION (`InScope`). The
 * guard proves the caller belongs to the workspace in the request, not that
 * the row is in it.
 *
 * ⚠ DAYS ARE `DATE` COLUMNS: midnight UTC on the way in and out
 * (`payrollDayToDate` / `payrollDayFromDate`), never an instant.
 */

type SortOrder = 'asc' | 'desc';

export interface InScope {
  organizationId: string;
  workspaceId: string;
}

export interface PayrollEmployeeRow extends InScope {
  id: string;
  crmContactId: string;
  name: string;
  position: string;
  basis: PayrollBasis;
  frequency: PayrollFrequency;
  rate: number;
  startDay: Date;
  endDay: Date | null;
  frequencySince: Date | null;
  version: number;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PayrollEmployeeFieldsRow {
  name: string;
  position: string;
  basis: PayrollBasis;
  frequency: PayrollFrequency;
  rate: number;
  startDay: Date;
  endDay: Date | null;
  frequencySince: Date | null;
}

export interface PayrollRecurringLineRow extends InScope {
  id: string;
  employeeId: string;
  kind: PayrollLineKind;
  label: string;
  amount: number;
  createdAt: Date;
}

export interface PayrollRunRow extends InScope {
  id: string;
  frequency: PayrollFrequency;
  periodFrom: Date;
  periodTo: Date;
  payDay: Date;
  status: PayrollRunStatus;
  version: number;
  reopened: number;
  correctsRunId: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  finalizedAt: Date | null;
  finalizedById: string | null;
  voidedAt: Date | null;
  voidedById: string | null;
  voidReason: string | null;
  paidAt: Date | null;
  paidById: string | null;
  paidPlace: string | null;
  booksState: PayrollBooksState;
  booksNote: string | null;
}

/** A payslip's figures, as every change stores them. */
export interface PayrollPayslipFiguresRow {
  name: string;
  position: string;
  basis: PayrollBasis;
  rate: number;
  coveredFrom: Date;
  coveredTo: Date;
  periodDays: number;
  coveredDays: number;
  dayHundredths: number;
  hourMinutes: number;
  overtimeMinutes: number;
  overtimeBp: number;
  baseOverride: number | null;
  base: number;
  overtime: number;
  gross: number;
  additions: number;
  deductions: number;
  net: number;
}

export interface PayrollPayslipRow extends InScope, PayrollPayslipFiguresRow {
  id: string;
  runId: string;
  employeeId: string;
  crmContactId: string;
  selfEdited: boolean;
  memberUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PayrollLineRow extends InScope {
  id: string;
  runId: string;
  payslipId: string;
  kind: PayrollLineKind;
  label: string;
  amount: number;
  recurring: boolean;
  createdAt: Date;
}

export interface PayrollChangeRow extends InScope {
  id: string;
  runId: string;
  actorId: string;
  text: string;
  createdAt: Date;
}

export interface PayrollSettingsRow {
  workspaceId: string;
  organizationId: string;
  weekStartsOn: number;
  overtimeBp: number;
  version: number;
  updatedAt: Date;
}

/** What a change to a run sets beside its version (compare-and-set): status, pay day, who and when. */
export interface PayrollRunVersionedData {
  status?: PayrollRunStatus;
  payDay?: Date;
  reopened?: { increment: number };
  finalizedAt?: Date | null;
  finalizedById?: string | null;
  voidedAt?: Date;
  voidedById?: string;
  voidReason?: string;
  paidAt?: Date;
  paidById?: string;
  paidPlace?: string;
  booksState?: PayrollBooksState;
  booksNote?: string | null;
}

/** A day range, as a `where` asks for one. */
interface DayRange {
  gte?: Date;
  lte?: Date;
}

export interface PayrollTransaction {
  payrollEmployee: {
    findFirst(args: {
      where: (InScope & { id: string }) | { workspaceId: string; crmContactId: string };
    }): Promise<PayrollEmployeeRow | null>;
    findMany(args: {
      where:
        | (InScope & { frequency?: PayrollFrequency; id?: { in: string[] } })
        /** A CRM merge (#256): the organization's employees naming one contact. */
        | { organizationId: string; crmContactId: string };
      orderBy: Array<{ name: SortOrder } | { id: SortOrder }>;
      take: number;
    }): Promise<PayrollEmployeeRow[]>;
    /** The cap: people still employed on or after today (`endDay` null or not before it). */
    count(args: { where: InScope & { OR: Array<{ endDay: null } | { endDay: { gte: Date } }> } }): Promise<number>;
    create(args: {
      data: InScope & PayrollEmployeeFieldsRow & { crmContactId: string; createdById: string };
    }): Promise<PayrollEmployeeRow>;
    updateMany(
      args:
        | {
            where: InScope & { id: string; version: number };
            data: Partial<PayrollEmployeeFieldsRow> & { version: { increment: number } };
          }
        /** A CRM merge: one row moves to the kept contact. */
        | { where: InScope & { id: string }; data: { crmContactId: string } },
    ): Promise<{ count: number }>;
  };

  payrollRecurringLine: {
    findFirst(args: { where: InScope & { id: string } }): Promise<PayrollRecurringLineRow | null>;
    findMany(args: {
      where: InScope & { employeeId: { in: string[] } };
      orderBy: Array<{ createdAt: SortOrder } | { id: SortOrder }>;
      take: number;
    }): Promise<PayrollRecurringLineRow[]>;
    create(args: {
      data: InScope & { employeeId: string; kind: PayrollLineKind; label: string; amount: number };
    }): Promise<PayrollRecurringLineRow>;
    deleteMany(args: { where: InScope & { id: string } }): Promise<{ count: number }>;
  };

  payrollRun: {
    findFirst(args: {
      where:
        | (InScope & { id: string })
        /** "Is there a run for this period already?" — not voided. */
        | (InScope & { frequency: PayrollFrequency; periodFrom: Date; status: { not: PayrollRunStatus } })
        /** The draft that corrects a voided run. */
        | (InScope & { correctsRunId: string });
    }): Promise<PayrollRunRow | null>;
    findMany(args: {
      where:
        | (InScope & { id?: { in: string[] } })
        /** The runs of my payslips (#289), across the organization. */
        | { organizationId: string; id: { in: string[] } }
        /** The summary (#287): runs that COUNT in a range — paid by pay day, finalized by period end. */
        | (InScope & {
            OR: Array<{ status: 'paid'; payDay: DayRange } | { status: 'finalized'; periodTo: DayRange }>;
          });
      orderBy: Array<{ periodFrom: SortOrder } | { createdAt: SortOrder } | { id: SortOrder }>;
      take: number;
    }): Promise<PayrollRunRow[]>;
    create(args: {
      data: InScope & {
        frequency: PayrollFrequency;
        periodFrom: Date;
        periodTo: Date;
        payDay: Date;
        correctsRunId: string | null;
        createdById: string;
      };
    }): Promise<PayrollRunRow>;
    /**
     * ⚠ COMPARE-AND-SET on `version`: every change to a run, its payslips or
     * their lines bumps it, and a screen holding an older one is refused
     * (`conflict`) rather than overwriting what somebody else just typed.
     */
    updateMany(
      args:
        | {
            where: InScope & { id: string; version: number };
            data: PayrollRunVersionedData & { version: { increment: number } };
          }
        /**
         * Whether a paid run reached the books (#288). NOT a version move: it
         * changes nothing a preparer typed, and a screen open on the run must
         * not be told it fell behind because the books answered.
         */
        | {
            where: InScope & { id: string; status: 'paid' };
            data: { booksState: PayrollBooksState; booksNote: string | null };
          },
    ): Promise<{ count: number }>;
  };

  payrollPayslip: {
    findFirst(args: { where: InScope & { id: string; runId: string } }): Promise<PayrollPayslipRow | null>;
    findMany(args: {
      where:
        | (InScope & { runId: { in: string[] } })
        /** Overlap and "last paid day": every payslip of these employees whose days reach `coveredTo`. */
        | (InScope & { employeeId: { in: string[] }; coveredTo?: DayRange; coveredFrom?: DayRange })
        /**
         * "My payslips" (#289): ACROSS THE ORGANIZATION, by the member recorded
         * at finalize — the one read with no workspace, and it names the person.
         */
        | { organizationId: string; memberUserId: string };
      orderBy: Array<{ name: SortOrder } | { coveredTo: SortOrder } | { id: SortOrder }>;
      take: number;
    }): Promise<PayrollPayslipRow[]>;
    create(args: {
      data: InScope &
        PayrollPayslipFiguresRow & {
          runId: string;
          employeeId: string;
          crmContactId: string;
          selfEdited?: boolean;
        };
    }): Promise<PayrollPayslipRow>;
    updateMany(args: {
      where: InScope & ({ id: string } | { runId: string });
      data: Partial<PayrollPayslipFiguresRow> & { selfEdited?: boolean; memberUserId?: string | null };
    }): Promise<{ count: number }>;
    deleteMany(args: { where: InScope & { id: string; runId: string } }): Promise<{ count: number }>;
  };

  payrollLine: {
    findFirst(args: { where: InScope & { id: string; runId: string } }): Promise<PayrollLineRow | null>;
    findMany(args: {
      where:
        | (InScope & ({ runId: { in: string[] } } | { payslipId: string }))
        /** The lines of my payslips (#289), across the organization. */
        | { organizationId: string; payslipId: { in: string[] } };
      orderBy: Array<{ createdAt: SortOrder } | { id: SortOrder }>;
      take: number;
    }): Promise<PayrollLineRow[]>;
    create(args: {
      data: InScope & {
        runId: string;
        payslipId: string;
        kind: PayrollLineKind;
        label: string;
        amount: number;
        recurring: boolean;
      };
    }): Promise<PayrollLineRow>;
    deleteMany(args: { where: InScope & ({ id: string; runId: string } | { payslipId: string }) }): Promise<{
      count: number;
    }>;
  };

  payrollChange: {
    findMany(args: {
      where: InScope & { runId: string };
      orderBy: Array<{ createdAt: SortOrder } | { id: SortOrder }>;
      take: number;
    }): Promise<PayrollChangeRow[]>;
    create(args: { data: InScope & { runId: string; actorId: string; text: string } }): Promise<PayrollChangeRow>;
  };

  payrollSettings: {
    findUnique(args: { where: { workspaceId: string } }): Promise<PayrollSettingsRow | null>;
    upsert(args: {
      where: { workspaceId: string };
      create: { workspaceId: string; organizationId: string; weekStartsOn: number; overtimeBp: number };
      update: { weekStartsOn: number; overtimeBp: number; version: { increment: number } };
    }): Promise<PayrollSettingsRow>;
  };
}

/** The read client: the same delegates. */
export type PayrollReadClient = PayrollTransaction;

/** The write client: the delegates plus one transaction. */
export interface PayrollWriteClient extends PayrollTransaction {
  $transaction<T>(fn: (tx: PayrollTransaction) => Promise<T>): Promise<T>;
}
