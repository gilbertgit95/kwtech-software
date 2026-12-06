'use client';

import type {
  ContactPickerDraft,
  ContactPickerDuplicate,
  ContactPickerEntry,
  ContactPickerGroup,
} from '@kwtech/web-ui/react';
import { PAYROLL_OPERATIONS } from '../operations.js';
import type {
  PayrollMyPayslipsView,
  PayrollOverviewView,
  PayrollRunView,
  PayrollSettingsView,
  PayrollSummaryView,
} from '../types.js';

/**
 * The browser's payroll API: one method per operation, each a POST to the
 * app's `/api/auth/graphql` proxy (the session stays in httpOnly cookies).
 * Errors are the API's own sentences.
 */
export const DEFAULT_GRAPHQL_PATH = '/api/auth/graphql';

type PayrollCall = Exclude<keyof typeof PAYROLL_OPERATIONS, 'payrollEvents'>;

export interface PayrollScopeView {
  organizationId: string;
  workspaceId: string;
}

/** What the employee form sends. Money in centavos. */
export interface PayrollEmployeeInputView {
  position: string;
  basis: string;
  frequency: string;
  rate: number;
  startDay: string;
  endDay: string | null;
}

export interface PayrollLineInputView {
  kind: string;
  label: string;
  amount: number;
}

/** A payslip change: omitted fields stay. `clearBaseOverride` works the base pay out again. */
export interface PayrollPayslipChangeView {
  dayHundredths?: number;
  hourMinutes?: number;
  overtimeMinutes?: number;
  baseOverride?: number;
  clearBaseOverride?: boolean;
}

/** Which run, at which version: every change to a run sends the version the screen read. */
export interface PayrollRunRef {
  runId: string;
  version: number;
}

export interface PayrollClient {
  /** My payslips (#289), across the organization. */
  myPayslips(organizationId: string): Promise<PayrollMyPayslipsView>;
  overview(scope: PayrollScopeView): Promise<PayrollOverviewView>;
  run(scope: PayrollScopeView, runId: string): Promise<PayrollRunView>;
  summary(scope: PayrollScopeView, from: string, to: string): Promise<PayrollSummaryView>;
  contacts(scope: PayrollScopeView, search: string): Promise<ContactPickerGroup[]>;
  contactDuplicates(scope: PayrollScopeView, draft: ContactPickerDraft): Promise<ContactPickerDuplicate[]>;
  addContact(scope: PayrollScopeView, draft: ContactPickerDraft): Promise<ContactPickerEntry>;
  addEmployee(scope: PayrollScopeView, crmContactId: string, input: PayrollEmployeeInputView): Promise<string>;
  saveEmployee(
    scope: PayrollScopeView,
    employeeId: string,
    version: number,
    input: PayrollEmployeeInputView,
  ): Promise<boolean>;
  addRecurringLine(scope: PayrollScopeView, employeeId: string, line: PayrollLineInputView): Promise<boolean>;
  removeRecurringLine(scope: PayrollScopeView, lineId: string): Promise<boolean>;
  createRun(scope: PayrollScopeView, frequency: string, periodFrom: string): Promise<string>;
  addRunEmployee(scope: PayrollScopeView, run: PayrollRunRef, employeeId: string): Promise<boolean>;
  removePayslip(scope: PayrollScopeView, run: PayrollRunRef, payslipId: string): Promise<boolean>;
  updatePayslip(
    scope: PayrollScopeView,
    run: PayrollRunRef,
    payslipId: string,
    change: PayrollPayslipChangeView,
  ): Promise<boolean>;
  addLine(scope: PayrollScopeView, run: PayrollRunRef, payslipId: string, line: PayrollLineInputView): Promise<boolean>;
  removeLine(scope: PayrollScopeView, run: PayrollRunRef, lineId: string): Promise<boolean>;
  refreshRates(scope: PayrollScopeView, run: PayrollRunRef): Promise<boolean>;
  setPayDay(scope: PayrollScopeView, run: PayrollRunRef, payDay: string): Promise<boolean>;
  pay(scope: PayrollScopeView, run: PayrollRunRef, input: { place: string; payDay: string }): Promise<boolean>;
  postToBooks(scope: PayrollScopeView, runId: string): Promise<boolean>;
  finalize(scope: PayrollScopeView, run: PayrollRunRef): Promise<boolean>;
  reopen(scope: PayrollScopeView, run: PayrollRunRef): Promise<boolean>;
  voidRun(scope: PayrollScopeView, run: PayrollRunRef, reason: string): Promise<boolean>;
  correct(scope: PayrollScopeView, run: PayrollRunRef, reason: string): Promise<string>;
  saveSettings(
    scope: PayrollScopeView,
    input: { weekStartsOn: number; overtimeBp: number; expectedVersion: number },
  ): Promise<PayrollSettingsView>;
}

export function createPayrollClient(options: { graphqlPath?: string } = {}): PayrollClient {
  const path = options.graphqlPath ?? DEFAULT_GRAPHQL_PATH;

  /** One request shape for every call. Throws the API's FIRST error message, written for a reader. */
  async function call<T>(
    operation: PayrollCall,
    scope: PayrollScopeView,
    variables: Record<string, unknown> = {},
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          query: PAYROLL_OPERATIONS[operation],
          variables: { organizationId: scope.organizationId, workspaceId: scope.workspaceId, ...variables },
        }),
        cache: 'no-store',
      });
    } catch {
      // ⚠ Say so, never pretend it saved: a payroll change that "went through" offline did not.
      throw new Error('Cannot reach the server — nothing was saved. Check the connection and try again.');
    }
    if (!response.ok) {
      throw new Error(response.status === 401 ? 'Your session has ended. Sign in again.' : 'Cannot reach the server.');
    }
    const body = (await response.json()) as { data?: Record<string, unknown>; errors?: { message: string }[] };
    if (body.errors?.length) throw new Error(body.errors[0]?.message ?? 'The request was refused.');
    if (!body.data || !(operation in body.data)) throw new Error('The server returned no data.');
    return body.data[operation] as T;
  }

  const runVars = (run: PayrollRunRef) => ({ runId: run.runId, expectedVersion: run.version });
  const contactInput = (draft: ContactPickerDraft) => ({
    name: draft.name,
    phone: draft.phone ?? null,
    email: draft.email ?? null,
    companyName: draft.companyName ?? null,
  });

  return {
    // ⚠ The document declares no workspace, so the empty one is never read (GraphQL ignores undeclared variables).
    myPayslips: (organizationId) => call('myPayrollPayslips', { organizationId, workspaceId: '' }),
    overview: (scope) => call('payrollOverview', scope),
    run: (scope, runId) => call('payrollRun', scope, { runId }),
    summary: (scope, from, to) => call('payrollSummary', scope, { from, to }),
    contacts: (scope, search) => call('payrollContacts', scope, { search }),
    contactDuplicates: (scope, draft) => call('payrollContactDuplicates', scope, { input: contactInput(draft) }),
    addContact: (scope, draft) => call('addPayrollContact', scope, { input: contactInput(draft) }),
    addEmployee: (scope, crmContactId, input) => call('addPayrollEmployee', scope, { crmContactId, input }),
    saveEmployee: (scope, employeeId, version, input) =>
      call('savePayrollEmployee', scope, { employeeId, expectedVersion: version, input }),
    addRecurringLine: (scope, employeeId, line) => call('addPayrollRecurringLine', scope, { employeeId, line }),
    removeRecurringLine: (scope, lineId) => call('removePayrollRecurringLine', scope, { lineId }),
    createRun: (scope, frequency, periodFrom) => call('createPayrollRun', scope, { frequency, periodFrom }),
    addRunEmployee: (scope, run, employeeId) => call('addPayrollRunEmployee', scope, { ...runVars(run), employeeId }),
    removePayslip: (scope, run, payslipId) => call('removePayrollPayslip', scope, { ...runVars(run), payslipId }),
    updatePayslip: (scope, run, payslipId, change) =>
      call('updatePayrollPayslip', scope, { ...runVars(run), payslipId, ...change }),
    addLine: (scope, run, payslipId, line) => call('addPayrollLine', scope, { ...runVars(run), payslipId, line }),
    removeLine: (scope, run, lineId) => call('removePayrollLine', scope, { ...runVars(run), lineId }),
    refreshRates: (scope, run) => call('refreshPayrollRates', scope, runVars(run)),
    setPayDay: (scope, run, payDay) => call('setPayrollPayDay', scope, { ...runVars(run), payDay }),
    pay: (scope, run, input) => call('payPayrollRun', scope, { ...runVars(run), ...input }),
    postToBooks: (scope, runId) => call('postPayrollRunToBooks', scope, { runId }),
    finalize: (scope, run) => call('finalizePayrollRun', scope, runVars(run)),
    reopen: (scope, run) => call('reopenPayrollRun', scope, runVars(run)),
    voidRun: (scope, run, reason) => call('voidPayrollRun', scope, { ...runVars(run), reason }),
    correct: (scope, run, reason) => call('correctPayrollRun', scope, { ...runVars(run), reason }),
    saveSettings: (scope, input) => call('savePayrollSettings', scope, input),
  };
}
