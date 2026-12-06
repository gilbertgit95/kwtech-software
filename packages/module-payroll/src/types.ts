/**
 * Shapes shared by the server half and the web half. Framework-free.
 */

/** A calendar day of the workspace, `YYYY-MM-DD`. A day has no zone. */
export type PayrollDay = string;

/** Mirrors `enum PayrollBasis`: how an employee's gross pay is worked out. */
export type PayrollBasis =
  /** A fixed amount for each of the employee's periods, prorated by calendar days when they start or end inside one. */
  | 'salary'
  /** A daily rate × the days worked, entered in the run. */
  | 'daily'
  /** An hourly rate × the hours, plus overtime hours × rate × the workspace's multiplier. */
  | 'hourly';

/** Mirrors `enum PayrollFrequency`: how often an employee is paid, and so which runs they are on. */
export type PayrollFrequency = 'weekly' | 'semi_monthly' | 'monthly';

/** Mirrors `enum PayrollBooksState`: whether a paid run reached the books (#288). */
export type PayrollBooksState = 'none' | 'posted' | 'not_posted' | 'not_connected';

/** Where pay came from: the books' places. */
export type PayrollPlace = 'cash' | 'ewallet' | 'bank';

/**
 * Mirrors `enum PayrollRunStatus`. `draft` → `finalized` → `paid` (#288), or
 * `voided` from any of the first three. A finalized run that is not paid may
 * be REOPENED to a draft.
 */
export type PayrollRunStatus = 'draft' | 'finalized' | 'paid' | 'voided';

/** Mirrors `enum PayrollLineKind`: money added to the gross (a bonus) or taken from it (SSS, a cash advance). */
export type PayrollLineKind = 'addition' | 'deduction';

/** One period of a frequency: inclusive days. */
export interface PayrollPeriod {
  frequency: PayrollFrequency;
  from: PayrollDay;
  to: PayrollDay;
}

/**
 * Every reason a payroll operation is refused. Each has ONE sentence in
 * `PAYROLL_REFUSAL_MESSAGES`, shown on the screen as it is.
 */
export type PayrollRefusal =
  | 'not_signed_in'
  | 'not_found'
  /** Somebody changed it since the screen read it. */
  | 'conflict'
  | 'invalid_name'
  | 'invalid_position'
  | 'invalid_basis'
  | 'invalid_frequency'
  | 'invalid_rate'
  | 'invalid_day'
  /** The end day is before the start day. */
  | 'invalid_dates'
  | 'invalid_amount'
  | 'invalid_label'
  | 'invalid_line_kind'
  /** Days or hours that are negative, too many, or finer than the screen offers. */
  | 'invalid_quantity'
  | 'invalid_period'
  | 'invalid_settings'
  /** The CRM is not connected or could not be asked. */
  | 'crm_unavailable'
  /** The contact picked was archived or merged away since. */
  | 'contact_archived'
  /** That contact is already an employee in this workspace. */
  | 'already_employee'
  /** The plan's cap on employees. The service writes the numbers into its own sentence. */
  | 'limit_reached'
  /** Only a draft can be changed this way. */
  | 'not_draft'
  /** Reopening needs a finalized run that is not paid. */
  | 'not_reopenable'
  /** The run is already voided. */
  | 'already_voided'
  /** Finalizing a run with nobody on it. */
  | 'empty_run'
  /** A payslip's net pay is below zero. The service names who and by how much. */
  | 'negative_net'
  /** The employee is already on another run, not voided, for some of these days. */
  | 'overlapping_run'
  /** The employee's dates do not reach into this period. */
  | 'not_employed_in_period'
  /** A run of this frequency for this period exists already, not voided. */
  | 'run_exists'
  /** A void's reason: 3 to 200 characters. */
  | 'invalid_reason'
  /** The employee is on a run that is not voided: their pay cannot be undone by ending them earlier than that. */
  | 'end_before_paid'
  /** Paying (#288): only a finalized run is paid. */
  | 'not_finalized'
  | 'invalid_place'
  | 'future_day'
  /** The run's net total is ₱0: nothing to pay. */
  | 'nothing_to_pay'
  /** The books are closed on the pay day (profit shared through it). */
  | 'books_closed'
  /** Post to books: the run is not paid, or already in the books. */
  | 'not_postable'
  /** The books refused to void a paid run's entry, for a reason of their own. */
  | 'books_refused';

// ── what the screens receive ────────────────────────────────────────────────

/** A recurring line: added to every new payslip of the employee ("SSS ₱450", "Rice allowance ₱500"). */
export interface PayrollRecurringLineView {
  id: string;
  kind: PayrollLineKind;
  label: string;
  /** Centavos. */
  amount: number;
}

/** One employee, with today's name from the CRM. */
export interface PayrollEmployeeView {
  id: string;
  crmContactId: string;
  /** Today's name from the CRM; the saved one when the CRM cannot say. */
  name: string;
  /** "was … at the time" when the saved name differs; null otherwise. */
  savedName: string | null;
  /** Why the name may be stale or odd ("archived in the CRM"); null when all is well. */
  crmNote: string | null;
  position: string;
  basis: PayrollBasis;
  frequency: PayrollFrequency;
  /** Centavos: per period (salary), per day, per hour. */
  rate: number;
  startDay: PayrollDay;
  endDay: PayrollDay | null;
  /** The first day the current frequency applies; null: from the start. */
  frequencySince: PayrollDay | null;
  /** The last day they were paid for on a run that is not voided; null: never. */
  lastPaidDay: PayrollDay | null;
  recurringLines: PayrollRecurringLineView[];
  version: number;
}

export interface PayrollLineView {
  id: string;
  kind: PayrollLineKind;
  label: string;
  amount: number;
  /** Copied from the employee's recurring lines when the payslip was made. */
  recurring: boolean;
}

export interface PayrollPayslipView {
  id: string;
  employeeId: string;
  crmContactId: string;
  name: string;
  position: string;
  basis: PayrollBasis;
  rate: number;
  coveredFrom: PayrollDay;
  coveredTo: PayrollDay;
  periodDays: number;
  coveredDays: number;
  dayHundredths: number;
  hourMinutes: number;
  overtimeMinutes: number;
  overtimeBp: number;
  baseOverride: number | null;
  computedBase: number;
  base: number;
  overtime: number;
  gross: number;
  additions: number;
  deductions: number;
  net: number;
  /** "From 10 Dec: 6 of 15 days" for a prorated salary; null otherwise. */
  prorationNote: string | null;
  /** The employee's pay settings changed since this payslip was made: "Refresh rates" would change it. */
  rateChanged: boolean;
  /** Somebody changed their OWN payslip on this run (#283, rule 10): shown at review, never blocking. */
  selfEdited: boolean;
  lines: PayrollLineView[];
}

/** One entry of a run's history: who did what, when. */
export interface PayrollChangeView {
  id: string;
  at: string;
  actorName: string;
  text: string;
}

/** A run as the list shows it. */
export interface PayrollRunSummaryView {
  id: string;
  frequency: PayrollFrequency;
  periodFrom: PayrollDay;
  periodTo: PayrollDay;
  payDay: PayrollDay;
  status: PayrollRunStatus;
  people: number;
  gross: number;
  additions: number;
  deductions: number;
  net: number;
  /** How many times it was reopened after being finalized. */
  reopened: number;
  /** The run this one corrects (it was voided and copied), or null. */
  correctsRunId: string | null;
  createdAt: string;
  finalizedAt: string | null;
  voidedAt: string | null;
  /** When it was marked paid, and from where; null until then (#288). */
  paidAt: string | null;
  paidPlace: PayrollPlace | null;
  booksState: PayrollBooksState;
  /** Why it is not in the books, in a sentence. */
  booksNote: string | null;
}

/** One run, whole. */
export interface PayrollRunView extends PayrollRunSummaryView {
  version: number;
  voidReason: string | null;
  /** The draft that corrects this voided run, or null. */
  correctedByRunId: string | null;
  payslips: PayrollPayslipView[];
  changes: PayrollChangeView[];
  /** Whether this install has books for payroll to record into (#288). */
  booksConnected: boolean;
  /** The first day the books take a pay run on (the day after profit was last shared); null: any day. */
  booksFirstOpenDay: PayrollDay | null;
}

export interface PayrollSettingsView {
  /** 0 for Sunday … 6 for Saturday. Monday (1) unless changed. */
  weekStartsOn: number;
  /** Overtime pay as a multiple of the hourly rate, in basis points: 12,500 is ×1.25. */
  overtimeBp: number;
  version: number;
}

/** The app's one read: settings, employees, recent runs, and the workspace's today. */
export interface PayrollOverviewView {
  today: PayrollDay;
  timeZone: string;
  settings: PayrollSettingsView;
  employees: PayrollEmployeeView[];
  runs: PayrollRunSummaryView[];
  /** The CRM could not be asked: names are as saved, and nobody new can be picked. */
  crmUnavailable: boolean;
  /** The plan's cap on employees; null: no cap. */
  employeeLimit: number | null;
}

/** One person's pay over a summary's range (#287). */
export interface PayrollSummaryEmployeeView {
  employeeId: string;
  name: string;
  /** How many counted runs they were on. */
  runs: number;
  gross: number;
  additions: number;
  deductions: number;
  net: number;
}

/** One counted run in a summary. */
export interface PayrollSummaryRunView {
  runId: string;
  frequency: PayrollFrequency;
  periodFrom: string;
  periodTo: string;
  /** The day it counts on: the pay day when paid, else the period's last day. */
  countedDay: string;
  paid: boolean;
  people: number;
  gross: number;
  additions: number;
  deductions: number;
  net: number;
}

/** What payroll came to over a range, counted by pay day (#287). */
export interface PayrollSummaryView {
  from: string;
  to: string;
  /** ⚠ More runs than one summary reads: the totals are incomplete, and the screen says so. */
  truncated: boolean;
  runs: number;
  people: number;
  gross: number;
  additions: number;
  deductions: number;
  net: number;
  /** The part of `net` on finalized runs not marked paid yet. */
  unpaidNet: number;
  byEmployee: PayrollSummaryEmployeeView[];
  byRun: PayrollSummaryRunView[];
}

/**
 * One of MY payslips (#289): the payslip, the run it is on and the workspace
 * that paid it — everything "My payslips" shows and prints, in one read.
 */
export interface PayrollMyPayslipView {
  payslip: PayrollPayslipView;
  runId: string;
  workspaceId: string;
  /** The workspace's name; null when the app could not say ("A workspace"). */
  workspaceName: string | null;
  frequency: PayrollFrequency;
  /** `finalized` (not paid yet) or `paid`: drafts and voided runs are never shown. */
  status: Extract<PayrollRunStatus, 'finalized' | 'paid'>;
  periodFrom: PayrollDay;
  periodTo: PayrollDay;
  payDay: PayrollDay;
  finalizedAt: string | null;
  reopened: number;
  paidAt: string | null;
}

export interface PayrollMyPayslipsView {
  items: PayrollMyPayslipView[];
  /** More than `PAYROLL_MY_PAYSLIPS_MAX`: the oldest are left off. */
  truncated: boolean;
}
