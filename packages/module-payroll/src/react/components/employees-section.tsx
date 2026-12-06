'use client';

import { ContactPicker, type ContactPickerValue, cn, contactInitials, LIST_KEYS } from '@kwtech/web-ui/react';
import { Minus, Plus, UserPlus, X } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { payrollDayText } from '../../domain/days.js';
import { parsePesos, pesoInputText, pesoText } from '../../domain/money.js';
import { PAYROLL_BASES, PAYROLL_BASIS_LABELS, PAYROLL_LABEL_MAX, PAYROLL_RATE_HINTS } from '../../domain/pay.js';
import { PAYROLL_FREQUENCIES, PAYROLL_FREQUENCY_LABELS } from '../../domain/periods.js';
import type { PayrollBasis, PayrollEmployeeView, PayrollFrequency, PayrollOverviewView } from '../../types.js';
import type { PayrollEmployeeInputView } from '../payroll-client.js';
import { type PayrollContext, usePayrollAction } from '../use-payroll.js';
import { employmentText, payText, rateText } from '../view/labels.js';
import { buttonClass, Field, INPUT_CLASS, Modal } from './controls.js';
import { Alert, RowButton, StatusChip, Tabs } from './layout.js';
import { EmptyState } from './runs-section.js';

/**
 * The people this workspace pays: CRM contacts, with how and how often.
 * Adding picks (or quickly adds) a CRM contact; nobody is typed in twice.
 * Ended people stay, marked, because their payslips do.
 */
export function EmployeesSection({
  payroll,
  overview,
  canPrepare,
  onChanged,
}: {
  payroll: PayrollContext;
  overview: PayrollOverviewView;
  canPrepare: boolean;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState<PayrollEmployeeView | 'new' | null>(null);
  const [showEnded, setShowEnded] = useState(false);
  const ended = (employee: PayrollEmployeeView) => employee.endDay !== null && employee.endDay < overview.today;
  const current = overview.employees.filter((employee) => !ended(employee));
  const shown = showEnded ? overview.employees : current;
  const endedCount = overview.employees.length - current.length;
  const limit = overview.employeeLimit;
  const atLimit = limit !== null && current.length >= limit;
  // The open employee, re-read from the overview after every change, so the dialog never shows a stale version.
  const open =
    editing === 'new' || editing === null ? editing : (overview.employees.find((one) => one.id === editing.id) ?? null);

  return (
    <section aria-labelledby="payroll-employees" className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="payroll-employees" className="text-base font-semibold tracking-tight">
            Employees
          </h2>
          {limit !== null ? (
            <p className="text-xs text-muted-foreground">
              {current.length} of {limit} on your plan · people who were ended do not count
            </p>
          ) : null}
        </div>
        {canPrepare ? (
          <button
            type="button"
            className={buttonClass('primary')}
            disabled={atLimit || overview.crmUnavailable}
            title={atLimit ? 'Your plan’s number of employees is reached.' : undefined}
            onClick={() => setEditing('new')}
          >
            <UserPlus aria-hidden="true" className="size-4" />
            Add employee
          </button>
        ) : null}
      </header>
      {atLimit && canPrepare ? (
        <p role="status" className="rounded-md bg-status-warning px-3 py-1.5 text-sm text-status-warning-foreground">
          Your plan’s number of employees is reached. End somebody who left, or upgrade the plan to add more.
        </p>
      ) : null}

      {overview.employees.length === 0 ? (
        <EmptyState
          title="Nobody on payroll yet"
          text="Pick people from your CRM — or add them there in the same step — and say how they are paid: a salary, a daily rate or an hourly rate."
          action={
            canPrepare ? (
              <button type="button" className={buttonClass('primary')} onClick={() => setEditing('new')}>
                <UserPlus aria-hidden="true" className="size-4" />
                Add from the CRM
              </button>
            ) : null
          }
        />
      ) : (
        <>
          <ul className="flex flex-col gap-1.5" {...LIST_KEYS}>
            {shown.map((employee) => {
              const status = employmentText(employee, overview.today);
              return (
                <li key={employee.id}>
                  <RowButton selected={false} onClick={() => setEditing(employee)}>
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={cn(
                          'grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary',
                          ended(employee) ? 'opacity-50' : null,
                        )}
                      >
                        {contactInitials(employee.name)}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{employee.name}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {employee.position ? `${employee.position} · ` : ''}
                          {payText(employee)}
                        </span>
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className="text-sm tabular-nums">{rateText(employee)}</span>
                      {status ? <StatusChip label={status} tone={ended(employee) ? 'neutral' : 'info'} /> : null}
                      {employee.crmNote ? (
                        <span className="text-xs text-status-warning-foreground">{employee.crmNote}</span>
                      ) : null}
                    </span>
                  </RowButton>
                </li>
              );
            })}
          </ul>
          {endedCount > 0 ? (
            <button
              type="button"
              className={cn(buttonClass('ghost', 'sm'), 'w-fit')}
              onClick={() => setShowEnded((on) => !on)}
            >
              {showEnded
                ? 'Hide people who were ended'
                : `Show ${endedCount} ${endedCount === 1 ? 'person' : 'people'} who were ended`}
            </button>
          ) : null}
        </>
      )}

      <EmployeeDialog
        open={open !== null}
        employee={open === 'new' ? null : open}
        payroll={payroll}
        overview={overview}
        canPrepare={canPrepare}
        onClose={() => setEditing(null)}
        onSaved={(closing) => {
          onChanged();
          if (closing) setEditing(null);
        }}
      />
    </section>
  );
}

interface EmployeeDraft {
  position: string;
  basis: PayrollBasis;
  frequency: PayrollFrequency;
  rate: string;
  startDay: string;
  endDay: string;
}

function draftOf(employee: PayrollEmployeeView | null, today: string): EmployeeDraft {
  if (!employee)
    return { position: '', basis: 'salary', frequency: 'semi_monthly', rate: '', startDay: today, endDay: '' };
  return {
    position: employee.position,
    basis: employee.basis,
    frequency: employee.frequency,
    rate: pesoInputText(employee.rate),
    startDay: employee.startDay,
    endDay: employee.endDay ?? '',
  };
}

/** The same checks the server runs, before sending: one sentence a field. */
function checkDraft(draft: EmployeeDraft): {
  input: PayrollEmployeeInputView | null;
  errors: Partial<Record<keyof EmployeeDraft, string>>;
} {
  const errors: Partial<Record<keyof EmployeeDraft, string>> = {};
  const rate = parsePesos(draft.rate);
  if (rate === null || rate <= 0) errors.rate = 'Type the rate in pesos, like 15000 or 610.50.';
  if (!draft.startDay) errors.startDay = 'Choose their first day.';
  if (draft.endDay && draft.endDay < draft.startDay) errors.endDay = 'The last day cannot be before the first day.';
  if (Object.keys(errors).length > 0 || rate === null) return { input: null, errors };
  return {
    input: {
      position: draft.position.trim(),
      basis: draft.basis,
      frequency: draft.frequency,
      rate,
      startDay: draft.startDay,
      endDay: draft.endDay || null,
    },
    errors,
  };
}

function EmployeeDialog({
  open,
  employee,
  payroll,
  overview,
  canPrepare,
  onClose,
  onSaved,
}: {
  open: boolean;
  employee: PayrollEmployeeView | null;
  payroll: PayrollContext;
  overview: PayrollOverviewView;
  canPrepare: boolean;
  onClose: () => void;
  onSaved: (closing: boolean) => void;
}) {
  const [who, setWho] = useState<ContactPickerValue | null>(null);
  const [draft, setDraft] = useState<EmployeeDraft>(() => draftOf(employee, overview.today));
  const [errors, setErrors] = useState<Partial<Record<keyof EmployeeDraft | 'who', string>>>({});
  const action = usePayrollAction();
  const picker = useMemo(
    () => ({
      search: (text: string) => payroll.client.contacts(payroll.scope, text),
      adding: {
        duplicates: (value: Parameters<typeof payroll.client.contactDuplicates>[1]) =>
          payroll.client.contactDuplicates(payroll.scope, value),
        create: (value: Parameters<typeof payroll.client.addContact>[1]) =>
          payroll.client.addContact(payroll.scope, value),
      },
    }),
    [payroll.client, payroll.scope],
  );
  const employeeId = employee?.id ?? null;

  // Reset when the dialog opens or switches person — not on every overview reload.
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the person, deliberately.
  useEffect(() => {
    if (!open) return;
    setWho(null);
    setDraft(draftOf(employee, overview.today));
    setErrors({});
    action.dismissError();
  }, [open, employeeId]);

  const set = <K extends keyof EmployeeDraft>(key: K, value: EmployeeDraft[K]) =>
    setDraft((old) => ({ ...old, [key]: value }));
  const readOnly = !canPrepare;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const checked = checkDraft(draft);
    const pickErrors = !employee && !who ? { who: 'Pick who this is from the CRM, or add them.' } : {};
    setErrors({ ...checked.errors, ...pickErrors });
    if (!checked.input || Object.keys(pickErrors).length > 0) return;
    const input = checked.input;
    const done = employee
      ? await action.run(
          () => payroll.client.saveEmployee(payroll.scope, employee.id, employee.version, input),
          'Could not save.',
        )
      : await action.run(
          () => payroll.client.addEmployee(payroll.scope, who?.entry.contactId ?? '', input),
          'Could not add the employee.',
        );
    if (done) onSaved(true);
  }

  return (
    <Modal open={open} wide title={employee ? employee.name : 'Add employee'} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        {employee ? (
          <p className="text-xs text-muted-foreground">
            {employee.savedName ? `${employee.savedName} · ` : ''}Name and contact details live in the CRM.
            {employee.lastPaidDay ? ` Last paid through ${payrollDayText(employee.lastPaidDay, true)}.` : ''}
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            <ContactPicker
              label="Who"
              value={who}
              onChange={setWho}
              search={picker.search}
              adding={picker.adding}
              placeholder="Search the CRM by name, phone or e-mail"
            />
            {errors.who ? (
              <p role="alert" className="text-xs text-destructive">
                {errors.who}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Not in the CRM yet? Type their name and choose Add.</p>
            )}
          </div>
        )}

        <Field label="Position" hint="Optional, shown on payslips: Cashier, Barista…">
          {(id, describedBy) => (
            <input
              id={id}
              aria-describedby={describedBy}
              className={INPUT_CLASS}
              value={draft.position}
              disabled={readOnly}
              onChange={(event) => set('position', event.target.value)}
            />
          )}
        </Field>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Paid by</span>
          <Tabs
            label="Paid by"
            tabs={PAYROLL_BASES.map((key) => ({ key, label: PAYROLL_BASIS_LABELS[key] }))}
            current={draft.basis}
            onChange={(key) => (readOnly ? undefined : set('basis', key))}
          />
        </div>

        <div className="grid gap-3 @md:grid-cols-2">
          <Field label="Rate (₱)" hint={PAYROLL_RATE_HINTS[draft.basis]} error={errors.rate}>
            {(id, describedBy) => (
              <input
                id={id}
                inputMode="decimal"
                aria-describedby={describedBy}
                aria-invalid={errors.rate ? true : undefined}
                className={cn(INPUT_CLASS, 'tabular-nums')}
                placeholder={draft.basis === 'salary' ? '15,000' : draft.basis === 'daily' ? '610' : '80'}
                value={draft.rate}
                disabled={readOnly}
                onChange={(event) => set('rate', event.target.value)}
              />
            )}
          </Field>
          <Field
            label="How often"
            hint={
              employee && draft.frequency !== employee.frequency && employee.lastPaidDay
                ? 'Starts after the days already on a run, so nobody is paid twice.'
                : undefined
            }
          >
            {(id, describedBy) => (
              <select
                id={id}
                aria-describedby={describedBy}
                className={INPUT_CLASS}
                value={draft.frequency}
                disabled={readOnly}
                onChange={(event) => set('frequency', event.target.value as PayrollFrequency)}
              >
                {PAYROLL_FREQUENCIES.map((key) => (
                  <option key={key} value={key}>
                    {PAYROLL_FREQUENCY_LABELS[key]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="First day" error={errors.startDay}>
            {(id, describedBy) => (
              <input
                id={id}
                type="date"
                aria-describedby={describedBy}
                className={INPUT_CLASS}
                value={draft.startDay}
                disabled={readOnly}
                onChange={(event) => set('startDay', event.target.value)}
              />
            )}
          </Field>
          <Field label="Last day" hint="Leave empty while they work here." error={errors.endDay}>
            {(id, describedBy) => (
              <input
                id={id}
                type="date"
                aria-describedby={describedBy}
                className={INPUT_CLASS}
                value={draft.endDay}
                min={draft.startDay}
                disabled={readOnly}
                onChange={(event) => set('endDay', event.target.value)}
              />
            )}
          </Field>
        </div>

        {employee ? (
          <RecurringLines employee={employee} payroll={payroll} readOnly={readOnly} onChanged={() => onSaved(false)} />
        ) : (
          <p className="text-xs text-muted-foreground">
            After adding them you can set lines that repeat on every payslip, like SSS or an allowance.
          </p>
        )}

        <Alert message={action.error} onDismiss={action.dismissError} />
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass('ghost')} onClick={onClose}>
            {readOnly ? 'Close' : 'Cancel'}
          </button>
          {readOnly ? null : (
            <button type="submit" className={buttonClass('primary')} disabled={action.busy}>
              {action.busy ? 'Saving…' : employee ? 'Save' : 'Add employee'}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}

/** Lines that go on every new payslip of this person. Payslips already made keep what they had. */
function RecurringLines({
  employee,
  payroll,
  readOnly,
  onChanged,
}: {
  employee: PayrollEmployeeView;
  payroll: PayrollContext;
  readOnly: boolean;
  onChanged: () => void;
}) {
  const action = usePayrollAction();
  const [kind, setKind] = useState<'addition' | 'deduction'>('deduction');
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  async function add() {
    const pesos = parsePesos(amount);
    if (label.trim() === '') return setProblem('Name the line, like “SSS”.');
    if (pesos === null || pesos <= 0) return setProblem('Type an amount above ₱0.');
    setProblem(null);
    const done = await action.run(
      () => payroll.client.addRecurringLine(payroll.scope, employee.id, { kind, label: label.trim(), amount: pesos }),
      'Could not add the line.',
    );
    if (done) {
      setLabel('');
      setAmount('');
      onChanged();
    }
  }

  return (
    <fieldset className="m-0 flex flex-col gap-2 rounded-lg border border-border p-3">
      <legend className="px-1 text-sm font-medium">Repeats on every payslip</legend>
      {employee.recurringLines.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nothing repeats yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {employee.recurringLines.map((line) => (
            <li key={line.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
              <span className="flex items-center gap-2">
                {line.kind === 'addition' ? (
                  <Plus aria-label="adds" className="size-3.5 text-status-success-foreground" />
                ) : (
                  <Minus aria-label="takes" className="size-3.5 text-status-error-foreground" />
                )}
                {line.label}
              </span>
              <span className="flex items-center gap-1">
                <span className="tabular-nums">{pesoText(line.kind === 'deduction' ? -line.amount : line.amount)}</span>
                {readOnly ? null : (
                  <button
                    type="button"
                    aria-label={`Stop repeating ${line.label}`}
                    className={buttonClass('ghost', 'sm')}
                    disabled={action.busy}
                    onClick={() =>
                      void action
                        .run(() => payroll.client.removeRecurringLine(payroll.scope, line.id), 'Could not remove it.')
                        .then((done) => (done ? onChanged() : undefined))
                    }
                  >
                    <X aria-hidden="true" className="size-3.5" />
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {readOnly ? null : (
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Adds or takes"
            className={cn(INPUT_CLASS, 'h-8 w-auto')}
            value={kind}
            onChange={(event) => setKind(event.target.value as 'addition' | 'deduction')}
          >
            <option value="deduction">Takes</option>
            <option value="addition">Adds</option>
          </select>
          <input
            aria-label="Line name"
            placeholder="SSS, rice allowance…"
            maxLength={PAYROLL_LABEL_MAX}
            className={cn(INPUT_CLASS, 'h-8 min-w-0 flex-1')}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
          />
          <input
            inputMode="decimal"
            aria-label="Amount in pesos"
            placeholder="₱0.00"
            className={cn(INPUT_CLASS, 'h-8 w-24 text-right tabular-nums')}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
          <button
            type="button"
            className={buttonClass('secondary', 'sm')}
            disabled={action.busy}
            onClick={() => void add()}
          >
            Add
          </button>
        </div>
      )}
      {problem ? (
        <p role="alert" className="text-xs text-destructive">
          {problem}
        </p>
      ) : null}
      <Alert message={action.error} onDismiss={action.dismissError} />
    </fieldset>
  );
}
