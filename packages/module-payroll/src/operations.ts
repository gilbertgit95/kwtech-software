/**
 * Every GraphQL document payroll sends, as data. The host validates each one
 * against the schema it serves (`apps/web-server/test/module-operations.test.ts`).
 *
 * ⚠ FRAMEWORK-FREE, and exported from the package ROOT rather than `/react`.
 */

const LINE = 'id kind label amount';
const EMPLOYEE = `id crmContactId name savedName crmNote position basis frequency rate startDay endDay frequencySince lastPaidDay recurringLines { ${LINE} } version`;
const SUMMARY =
  'id frequency periodFrom periodTo payDay status people gross additions deductions net reopened correctsRunId createdAt finalizedAt voidedAt paidAt paidPlace booksState booksNote';
const PAYSLIP = `id employeeId crmContactId name position basis rate coveredFrom coveredTo periodDays coveredDays dayHundredths hourMinutes overtimeMinutes overtimeBp baseOverride computedBase base overtime gross additions deductions net prorationNote rateChanged selfEdited lines { ${LINE} recurring }`;
const SETTINGS = 'weekStartsOn overtimeBp version';
const CONTACT_ENTRY =
  'contactId contactName companyId companyName title label phone email details { id kind value label primary }';
const SCOPE_VARS = '$organizationId: String!, $workspaceId: String!';
const SCOPE_ARGS = 'organizationId: $organizationId, workspaceId: $workspaceId';
const RUN_VARS = `${SCOPE_VARS}, $runId: String!, $expectedVersion: Int!`;
const RUN_ARGS = `${SCOPE_ARGS}, runId: $runId, expectedVersion: $expectedVersion`;

export const PAYROLL_OPERATIONS = {
  /** My payslips (#289): ORGANIZATION scope — no workspace, and no person named: the caller's own. */
  myPayrollPayslips: `query MyPayrollPayslips($organizationId: String!) {
    myPayrollPayslips(organizationId: $organizationId) {
      items {
        payslip { ${PAYSLIP} }
        runId workspaceId workspaceName frequency status periodFrom periodTo payDay finalizedAt reopened paidAt
      }
      truncated
    }
  }`,

  // ── reading ───────────────────────────────────────────────────────────────

  payrollOverview: `query PayrollOverview(${SCOPE_VARS}) {
    payrollOverview(${SCOPE_ARGS}) {
      today timeZone settings { ${SETTINGS} } employees { ${EMPLOYEE} } runs { ${SUMMARY} } crmUnavailable employeeLimit
    }
  }`,

  payrollRun: `query PayrollRun(${SCOPE_VARS}, $runId: String!) {
    payrollRun(${SCOPE_ARGS}, runId: $runId) {
      ${SUMMARY} version voidReason correctedByRunId payslips { ${PAYSLIP} } changes { id at actorName text } booksConnected booksFirstOpenDay
    }
  }`,

  payrollSummary: `query PayrollSummary(${SCOPE_VARS}, $from: String!, $to: String!) {
    payrollSummary(${SCOPE_ARGS}, from: $from, to: $to) {
      from to truncated runs people gross additions deductions net unpaidNet
      byEmployee { employeeId name runs gross additions deductions net }
      byRun { runId frequency periodFrom periodTo countedDay paid people gross additions deductions net }
    }
  }`,

  payrollEvents: `subscription PayrollEvents(${SCOPE_VARS}) {
    payrollEvents(${SCOPE_ARGS}) { kind runId actorId }
  }`,

  // ── the CRM picker ────────────────────────────────────────────────────────

  payrollContacts: `query PayrollContacts(${SCOPE_VARS}, $search: String) {
    payrollContacts(${SCOPE_ARGS}, search: $search) { contactId name entries { ${CONTACT_ENTRY} } }
  }`,

  payrollContactDuplicates: `query PayrollContactDuplicates(${SCOPE_VARS}, $input: AddPayrollContactInput!) {
    payrollContactDuplicates(${SCOPE_ARGS}, input: $input) { contactId name reasons entries { ${CONTACT_ENTRY} } }
  }`,

  addPayrollContact: `mutation AddPayrollContact(${SCOPE_VARS}, $input: AddPayrollContactInput!) {
    addPayrollContact(${SCOPE_ARGS}, input: $input) { ${CONTACT_ENTRY} }
  }`,

  // ── employees ─────────────────────────────────────────────────────────────

  addPayrollEmployee: `mutation AddPayrollEmployee(${SCOPE_VARS}, $crmContactId: String!, $input: PayrollEmployeeInput!) {
    addPayrollEmployee(${SCOPE_ARGS}, crmContactId: $crmContactId, input: $input)
  }`,

  savePayrollEmployee: `mutation SavePayrollEmployee(${SCOPE_VARS}, $employeeId: String!, $expectedVersion: Int!, $input: PayrollEmployeeInput!) {
    savePayrollEmployee(${SCOPE_ARGS}, employeeId: $employeeId, expectedVersion: $expectedVersion, input: $input)
  }`,

  addPayrollRecurringLine: `mutation AddPayrollRecurringLine(${SCOPE_VARS}, $employeeId: String!, $line: PayrollLineInput!) {
    addPayrollRecurringLine(${SCOPE_ARGS}, employeeId: $employeeId, line: $line)
  }`,

  removePayrollRecurringLine: `mutation RemovePayrollRecurringLine(${SCOPE_VARS}, $lineId: String!) {
    removePayrollRecurringLine(${SCOPE_ARGS}, lineId: $lineId)
  }`,

  // ── drafting runs ─────────────────────────────────────────────────────────

  createPayrollRun: `mutation CreatePayrollRun(${SCOPE_VARS}, $frequency: String!, $periodFrom: String!) {
    createPayrollRun(${SCOPE_ARGS}, frequency: $frequency, periodFrom: $periodFrom)
  }`,

  addPayrollRunEmployee: `mutation AddPayrollRunEmployee(${RUN_VARS}, $employeeId: String!) {
    addPayrollRunEmployee(${RUN_ARGS}, employeeId: $employeeId)
  }`,

  removePayrollPayslip: `mutation RemovePayrollPayslip(${RUN_VARS}, $payslipId: String!) {
    removePayrollPayslip(${RUN_ARGS}, payslipId: $payslipId)
  }`,

  updatePayrollPayslip: `mutation UpdatePayrollPayslip(${RUN_VARS}, $payslipId: String!, $dayHundredths: Int, $hourMinutes: Int, $overtimeMinutes: Int, $baseOverride: Int, $clearBaseOverride: Boolean) {
    updatePayrollPayslip(${RUN_ARGS}, payslipId: $payslipId, dayHundredths: $dayHundredths, hourMinutes: $hourMinutes, overtimeMinutes: $overtimeMinutes, baseOverride: $baseOverride, clearBaseOverride: $clearBaseOverride)
  }`,

  addPayrollLine: `mutation AddPayrollLine(${RUN_VARS}, $payslipId: String!, $line: PayrollLineInput!) {
    addPayrollLine(${RUN_ARGS}, payslipId: $payslipId, line: $line)
  }`,

  removePayrollLine: `mutation RemovePayrollLine(${RUN_VARS}, $lineId: String!) {
    removePayrollLine(${RUN_ARGS}, lineId: $lineId)
  }`,

  refreshPayrollRates: `mutation RefreshPayrollRates(${RUN_VARS}) {
    refreshPayrollRates(${RUN_ARGS})
  }`,

  setPayrollPayDay: `mutation SetPayrollPayDay(${RUN_VARS}, $payDay: String!) {
    setPayrollPayDay(${RUN_ARGS}, payDay: $payDay)
  }`,

  // ── freezing ──────────────────────────────────────────────────────────────

  payPayrollRun: `mutation PayPayrollRun(${RUN_VARS}, $place: String!, $payDay: String!) {
    payPayrollRun(${RUN_ARGS}, place: $place, payDay: $payDay)
  }`,

  postPayrollRunToBooks: `mutation PostPayrollRunToBooks(${SCOPE_VARS}, $runId: String!) {
    postPayrollRunToBooks(${SCOPE_ARGS}, runId: $runId)
  }`,

  finalizePayrollRun: `mutation FinalizePayrollRun(${RUN_VARS}) {
    finalizePayrollRun(${RUN_ARGS})
  }`,

  reopenPayrollRun: `mutation ReopenPayrollRun(${RUN_VARS}) {
    reopenPayrollRun(${RUN_ARGS})
  }`,

  voidPayrollRun: `mutation VoidPayrollRun(${RUN_VARS}, $reason: String!) {
    voidPayrollRun(${RUN_ARGS}, reason: $reason)
  }`,

  correctPayrollRun: `mutation CorrectPayrollRun(${RUN_VARS}, $reason: String!) {
    correctPayrollRun(${RUN_ARGS}, reason: $reason)
  }`,

  savePayrollSettings: `mutation SavePayrollSettings(${SCOPE_VARS}, $weekStartsOn: Int!, $overtimeBp: Int!, $expectedVersion: Int!) {
    savePayrollSettings(${SCOPE_ARGS}, weekStartsOn: $weekStartsOn, overtimeBp: $overtimeBp, expectedVersion: $expectedVersion) { ${SETTINGS} }
  }`,
} as const;

export type PayrollOperationName = keyof typeof PAYROLL_OPERATIONS;
