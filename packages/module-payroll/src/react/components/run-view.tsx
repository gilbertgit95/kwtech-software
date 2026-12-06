'use client';

import { useWorkspaceName } from '@kwtech/module-kit/react';
import { ConfirmDialog, cn } from '@kwtech/web-ui/react';
import {
  AlertTriangle,
  ArrowLeft,
  BookCheck,
  Check,
  CheckCircle2,
  History,
  Lock,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  Undo2,
  Wallet,
  X,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { payrollDayText } from '../../domain/days.js';
import { parsePesos, pesoInputText, pesoText } from '../../domain/money.js';
import {
  PAYROLL_LABEL_MAX,
  parsePayrollDays,
  parsePayrollHours,
  payrollDaysText,
  payrollHoursText,
} from '../../domain/pay.js';
import { payrollPayslipFigures } from '../../domain/payslips.js';
import { PAYROLL_PLACE_LABELS, PAYROLL_PLACES, PAYROLL_REASON_MAX } from '../../domain/runs.js';
import type { PayrollOverviewView, PayrollPayslipView, PayrollPlace, PayrollRunView } from '../../types.js';
import type { PayrollPayslipChangeView, PayrollRunRef } from '../payroll-client.js';
import { type PayrollContext, usePayrollAction, usePayrollData } from '../use-payroll.js';
import { booksChip, rateText, reviewNotes, runChip, runTitle, workText } from '../view/labels.js';
import { payslipsHtml } from '../view/payslip.js';
import { buttonClass, Field, INPUT_CLASS, Modal } from './controls.js';
import { Alert, Empty, StatusChip, Tabs } from './layout.js';
import { printHtml } from './print-frame.js';

type Step = 'work' | 'lines' | 'review';

const STEPS: readonly { key: Step; label: string; hint: string }[] = [
  { key: 'work', label: 'Days & hours', hint: 'What each person worked' },
  { key: 'lines', label: 'Additions & deductions', hint: 'Bonuses, SSS, cash advances…' },
  { key: 'review', label: 'Review & finalize', hint: 'Check, then freeze it' },
];

/** Labels a preparer reaches for, offered as they type — never a fixed list. */
const LINE_SUGGESTIONS = [
  'SSS',
  'PhilHealth',
  'Pag-IBIG',
  'Withholding tax',
  'Cash advance',
  'Loan payment',
  'Bonus',
  'Allowance',
  'Overtime adjustment',
  '13th month pay',
];

/**
 * ONE RUN, as a guided flow (#283, "modern and easy to use"): a draft walks
 * through Days & hours → Additions & deductions → Review & finalize, with the
 * totals live at the top; a finalized run is read-only, with Reopen, Correct
 * and Void and the reason each needs.
 *
 * ⚠ EVERY CHANGE SENDS THE VERSION THIS SCREEN READ. Somebody else's change
 * in between is refused (`conflict`), the run reloads, and the person tries
 * again on what is really there.
 */
export function RunView({
  payroll,
  overview,
  runId,
  canPrepare,
  canFinalize,
  canPay,
  onBack,
  onOpenRun,
  onChanged,
}: {
  payroll: PayrollContext;
  overview: PayrollOverviewView;
  runId: string;
  canPrepare: boolean;
  canFinalize: boolean;
  canPay: boolean;
  onBack: () => void;
  onOpenRun: (runId: string) => void;
  onChanged: () => void;
}) {
  const load = useCallback(() => payroll.client.run(payroll.scope, runId), [payroll.client, payroll.scope, runId]);
  const data = usePayrollData(payroll.scope, load, 'Could not load this run.');
  const action = usePayrollAction();
  const [step, setStep] = useState<Step>('work');
  const businessName = useWorkspaceName();
  const run = data.data;
  /** Prints the payslips given (all, or one), one per page. A draft prints marked DRAFT. */
  const print = useCallback(
    (slips: readonly PayrollPayslipView[]) => {
      if (!run || slips.length === 0) return;
      printHtml(
        payslipsHtml(run, slips, {
          businessName: businessName ?? 'Payslip',
          timeZone: overview.timeZone,
          printedAt: new Date(),
        }),
      );
    },
    [run, businessName, overview.timeZone],
  );

  /** Runs one change against the version on screen, then reloads — on a refusal too, so a conflict shows what changed. */
  const change = useCallback(
    async <T,>(write: (ref: PayrollRunRef) => Promise<T>, fallback: string): Promise<T | null> => {
      if (!run) return null;
      const result = await action.run(() => write({ runId: run.id, version: run.version }), fallback);
      await data.reload();
      onChanged();
      return result;
    },
    [run, action.run, data.reload, onChanged],
  );

  if (!run) {
    return (
      <div className="flex flex-col gap-3">
        <BackButton onBack={onBack} />
        <Alert message={data.error} />
        <Empty>{data.loading ? 'Loading the run…' : 'This run could not be opened.'}</Empty>
      </div>
    );
  }

  const editable = run.status === 'draft' && canPrepare;
  const chip = runChip(run);

  return (
    <div className="flex flex-col gap-4">
      <BackButton onBack={onBack} />

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className={cn('text-lg font-semibold tracking-tight', run.status === 'voided' ? 'line-through' : null)}>
            {runTitle(run)}
          </h2>
          <StatusChip label={chip.label} tone={chip.tone} />
          {run.payslips.length > 0 ? (
            <button
              type="button"
              className={cn(buttonClass('secondary', 'sm'), 'ml-auto')}
              title={run.status === 'draft' ? 'Prints marked DRAFT, to check on paper before finalizing.' : undefined}
              onClick={() => print(run.payslips)}
            >
              <Printer aria-hidden="true" className="size-3.5" />
              {run.status === 'draft' ? 'Print draft' : 'Print payslips'}
            </button>
          ) : null}
        </div>
        <RunBanners run={run} onOpenRun={onOpenRun} />
        <BooksBanner
          run={run}
          canPay={canPay}
          busy={action.busy}
          payroll={payroll}
          onDone={() => {
            void data.reload();
            onChanged();
          }}
          onError={action.setError}
        />
        <Totals run={run} />
        <PayDay
          run={run}
          editable={editable}
          today={overview.today}
          busy={action.busy}
          change={change}
          payroll={payroll}
        />
      </header>

      <Alert message={action.error ?? data.error} onDismiss={action.dismissError} />

      {run.status === 'draft' ? (
        <>
          <Stepper current={step} onChange={setStep} />
          {step === 'work' ? (
            <WorkStep
              run={run}
              overview={overview}
              editable={editable}
              busy={action.busy}
              change={change}
              payroll={payroll}
            />
          ) : null}
          {step === 'lines' ? (
            <LinesStep run={run} editable={editable} busy={action.busy} change={change} payroll={payroll} />
          ) : null}
          {step === 'review' ? (
            <ReviewStep
              run={run}
              canFinalize={canFinalize}
              busy={action.busy}
              change={change}
              payroll={payroll}
              onPrint={print}
            />
          ) : null}
          <StepNav current={step} onChange={setStep} />
        </>
      ) : (
        <FrozenRun
          run={run}
          canFinalize={canFinalize}
          busy={action.busy}
          change={change}
          payroll={payroll}
          onOpenRun={onOpenRun}
          onPrint={print}
        />
      )}
      {run.status === 'finalized' && canPay ? (
        <PayStep run={run} today={overview.today} busy={action.busy} change={change} payroll={payroll} />
      ) : null}
      {run.status === 'finalized' && !canPay ? (
        <p className="text-sm text-muted-foreground">
          Somebody with “Pay payroll” marks the run paid, which records it in the books.
        </p>
      ) : null}

      <RunHistory run={run} timeZone={overview.timeZone} />
    </div>
  );
}

type Change = <T>(write: (ref: PayrollRunRef) => Promise<T>, fallback: string) => Promise<T | null>;

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className={cn(buttonClass('ghost', 'sm'), 'w-fit')} onClick={onBack}>
      <ArrowLeft aria-hidden="true" className="size-4" />
      All runs
    </button>
  );
}

/** Why this run looks the way it does: reopened, voided, or a correction. Each with its next step. */
function RunBanners({ run, onOpenRun }: { run: PayrollRunView; onOpenRun: (runId: string) => void }) {
  return (
    <>
      {run.status === 'draft' && run.reopened > 0 ? (
        <p role="status" className="rounded-md bg-status-warning px-3 py-1.5 text-sm text-status-warning-foreground">
          Reopened for changes. Payslips printed before this may differ from the final ones — finalize again when done.
        </p>
      ) : null}
      {run.status === 'voided' ? (
        <p role="status" className="rounded-md bg-muted px-3 py-1.5 text-sm text-muted-foreground">
          Voided{run.voidReason ? `: ${run.voidReason}` : ''}. It stays for the record and counts in no total.{' '}
          {run.correctedByRunId ? (
            <button
              type="button"
              className="font-medium text-primary underline"
              onClick={() => onOpenRun(run.correctedByRunId ?? '')}
            >
              Open the corrected run
            </button>
          ) : null}
        </p>
      ) : null}
      {run.correctsRunId ? (
        <p className="text-xs text-muted-foreground">
          This run corrects a voided one.{' '}
          <button
            type="button"
            className="font-medium text-primary underline"
            onClick={() => onOpenRun(run.correctsRunId ?? '')}
          >
            Open the voided run
          </button>
        </p>
      ) : null}
    </>
  );
}

/** Four figures, always visible: what the run adds up to right now. */
function Totals({ run }: { run: PayrollRunView }) {
  const cells = [
    { label: 'Gross', value: run.gross },
    { label: 'Additions', value: run.additions },
    { label: 'Deductions', value: -run.deductions },
    { label: 'Net pay', value: run.net, strong: true },
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
      {cells.map((cell) => (
        <div
          key={cell.label}
          className={cn(
            'rounded-lg border border-border p-3',
            cell.strong ? 'border-primary/40 bg-primary/5' : 'bg-card',
          )}
        >
          <dt className="text-xs text-muted-foreground">{cell.label}</dt>
          <dd className={cn('text-base tabular-nums', cell.strong ? 'font-semibold' : 'font-medium')}>
            {pesoText(cell.value)}
          </dd>
        </div>
      ))}
      <div className="col-span-2 text-xs text-muted-foreground @lg:col-span-4">
        {run.people === 1 ? '1 person' : `${run.people} people`}
      </div>
    </dl>
  );
}

function PayDay({
  run,
  editable,
  today,
  busy,
  change,
  payroll,
}: {
  run: PayrollRunView;
  editable: boolean;
  today: string;
  busy: boolean;
  change: Change;
  payroll: PayrollContext;
}) {
  const [value, setValue] = useState(run.payDay);
  useEffect(() => setValue(run.payDay), [run.payDay]);
  if (!editable) return <p className="text-sm text-muted-foreground">Pay day: {payrollDayText(run.payDay, true)}</p>;
  return (
    <label className="flex w-fit items-center gap-2 text-sm">
      <span className="text-muted-foreground">Pay day</span>
      <input
        type="date"
        className={cn(INPUT_CLASS, 'w-auto')}
        value={value}
        min={run.periodFrom}
        disabled={busy}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          if (value && value !== run.payDay) {
            void change((ref) => payroll.client.setPayDay(payroll.scope, ref, value), 'Could not change the pay day.');
          }
        }}
      />
      {value === today ? <span className="text-xs text-muted-foreground">today</span> : null}
    </label>
  );
}

/** The three steps, as numbered pills: done, current, next. Any step can be opened. */
function Stepper({ current, onChange }: { current: Step; onChange: (step: Step) => void }) {
  const index = STEPS.findIndex((step) => step.key === current);
  return (
    <ol className="grid grid-cols-3 gap-1.5" aria-label="Steps">
      {STEPS.map((step, at) => {
        const state = at < index ? 'done' : at === index ? 'current' : 'next';
        return (
          <li key={step.key}>
            <button
              type="button"
              aria-current={state === 'current' ? 'step' : undefined}
              onClick={() => onChange(step.key)}
              className={cn(
                'flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                state === 'current' ? 'border-primary bg-primary/5' : 'border-border hover:bg-accent',
              )}
            >
              <span
                className={cn(
                  'grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold',
                  state === 'done' ? 'bg-primary text-primary-foreground' : null,
                  state === 'current' ? 'border-2 border-primary text-primary' : null,
                  state === 'next' ? 'bg-muted text-muted-foreground' : null,
                )}
              >
                {state === 'done' ? <Check aria-hidden="true" className="size-3.5" /> : at + 1}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{step.label}</span>
                <span className="hidden truncate text-xs text-muted-foreground @md:block">{step.hint}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StepNav({ current, onChange }: { current: Step; onChange: (step: Step) => void }) {
  const index = STEPS.findIndex((step) => step.key === current);
  const previous = STEPS[index - 1];
  const next = STEPS[index + 1];
  return (
    <div className="flex justify-between gap-2 border-t border-border pt-3">
      {previous ? (
        <button type="button" className={buttonClass('secondary')} onClick={() => onChange(previous.key)}>
          ← {previous.label}
        </button>
      ) : (
        <span />
      )}
      {next ? (
        <button type="button" className={buttonClass('primary')} onClick={() => onChange(next.key)}>
          Next: {next.label} →
        </button>
      ) : null}
    </div>
  );
}

// ── step 1: days & hours ────────────────────────────────────────────────────

/**
 * Days and hours, like a spreadsheet: one row a person, the fields their
 * basis needs, gross pay worked out as they type with the server's own rule,
 * and saved when they leave the field (or press Enter).
 */
function WorkStep({
  run,
  overview,
  editable,
  busy,
  change,
  payroll,
}: {
  run: PayrollRunView;
  overview: PayrollOverviewView;
  editable: boolean;
  busy: boolean;
  change: Change;
  payroll: PayrollContext;
}) {
  const [removing, setRemoving] = useState<PayrollPayslipView | null>(null);
  const onRun = new Set(run.payslips.map((slip) => slip.employeeId));
  const addable = overview.employees.filter(
    (employee) => employee.frequency === run.frequency && !onRun.has(employee.id),
  );
  const anyStale = run.payslips.some((slip) => slip.rateChanged);
  const save = (slip: PayrollPayslipView, update: PayrollPayslipChangeView) =>
    void change((ref) => payroll.client.updatePayslip(payroll.scope, ref, slip.id, update), 'Could not save.');

  return (
    <section aria-label="Days and hours" className="flex flex-col gap-3">
      {anyStale && editable ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-status-info px-3 py-2 text-sm text-status-info-foreground">
          Somebody’s pay settings changed since this run started.
          <button
            type="button"
            className={buttonClass('secondary', 'sm')}
            disabled={busy}
            onClick={() =>
              void change((ref) => payroll.client.refreshRates(payroll.scope, ref), 'Could not refresh the rates.')
            }
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            Refresh rates
          </button>
        </div>
      ) : null}

      {run.payslips.length === 0 ? (
        <Empty>Nobody is on this run yet. Add people below.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Person</th>
                <th className="px-3 py-2 text-left font-medium">Worked</th>
                <th className="px-3 py-2 text-right font-medium">Gross</th>
                {editable ? <th className="w-10 px-1 py-2" aria-label="Actions" /> : null}
              </tr>
            </thead>
            <tbody>
              {run.payslips.map((slip) => (
                <tr key={slip.id} className="border-t border-border align-top">
                  <td className="px-3 py-2">
                    <span className="block font-medium">{slip.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {slip.position ? `${slip.position} · ` : ''}
                      {rateText(slip)}
                    </span>
                    {slip.prorationNote ? (
                      <span className="mt-0.5 block text-xs text-status-warning-foreground">{slip.prorationNote}</span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2">
                    <WorkCells slip={slip} editable={editable && !busy} onSave={(update) => save(slip, update)} />
                  </td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">{pesoText(slip.gross)}</td>
                  {editable ? (
                    <td className="px-1 py-2">
                      <button
                        type="button"
                        aria-label={`Take ${slip.name} off this run`}
                        className={buttonClass('ghost', 'sm')}
                        onClick={() => setRemoving(slip)}
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editable && addable.length > 0 ? (
        <AddPerson
          options={addable.map((employee) => ({ id: employee.id, name: employee.name }))}
          busy={busy}
          onAdd={(employeeId) =>
            void change((ref) => payroll.client.addRunEmployee(payroll.scope, ref, employeeId), 'Could not add them.')
          }
        />
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        title={`Take ${removing?.name ?? 'them'} off this run?`}
        description="Their days, hours and lines on this run are removed. They can be added back."
        confirmLabel="Take off"
        danger
        pending={busy}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const slip = removing;
          setRemoving(null);
          if (slip)
            void change((ref) => payroll.client.removePayslip(payroll.scope, ref, slip.id), 'Could not take them off.');
        }}
      />
    </section>
  );
}

/**
 * The fields a payslip's basis needs. Typing shows the gross at once (the
 * same rule the server stores); leaving a field saves it, and a value the
 * period cannot hold is refused right there, saying why.
 */
function WorkCells({
  slip,
  editable,
  onSave,
}: {
  slip: PayrollPayslipView;
  editable: boolean;
  onSave: (update: PayrollPayslipChangeView) => void;
}) {
  const [days, setDays] = useState(payrollDaysText(slip.dayHundredths));
  const [hours, setHours] = useState(payrollHoursText(slip.hourMinutes));
  const [overtime, setOvertime] = useState(payrollHoursText(slip.overtimeMinutes));
  const [base, setBase] = useState(pesoInputText(slip.base));
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    setDays(payrollDaysText(slip.dayHundredths));
    setHours(payrollHoursText(slip.hourMinutes));
    setOvertime(payrollHoursText(slip.overtimeMinutes));
    setBase(pesoInputText(slip.base));
  }, [slip.dayHundredths, slip.hourMinutes, slip.overtimeMinutes, slip.base]);

  if (!editable) return <span className="text-muted-foreground">{workText(slip)}</span>;

  const commit = (update: PayrollPayslipChangeView | null, message: string) => {
    if (!update) {
      setProblem(message);
      return;
    }
    setProblem(null);
    onSave(update);
  };
  const enter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') event.currentTarget.blur();
  };

  if (slip.basis === 'salary') {
    const preview = parsePesos(base);
    return (
      <div className="flex flex-col gap-1">
        <label className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Base pay ₱</span>
          <input
            inputMode="decimal"
            aria-label={`${slip.name}'s base pay`}
            className={cn(INPUT_CLASS, 'h-8 w-28 text-right tabular-nums')}
            value={base}
            onChange={(event) => setBase(event.target.value)}
            onKeyDown={enter}
            onBlur={() => {
              if (preview === slip.base) return;
              commit(preview === null ? null : { baseOverride: preview }, 'Type an amount, like 7500 or 7,500.50.');
            }}
          />
        </label>
        {slip.baseOverride !== null ? (
          <button
            type="button"
            className="w-fit text-xs text-primary underline"
            onClick={() => onSave({ clearBaseOverride: true })}
          >
            Use the worked-out {pesoText(slip.computedBase)}
          </button>
        ) : null}
        {problem ? (
          <span role="alert" className="text-xs text-destructive">
            {problem}
          </span>
        ) : null}
      </div>
    );
  }

  if (slip.basis === 'daily') {
    const parsed = parsePayrollDays(days, slip.periodDays);
    return (
      <div className="flex flex-col gap-1">
        <label className="flex items-center gap-2">
          <input
            inputMode="decimal"
            aria-label={`${slip.name}'s days worked`}
            className={cn(INPUT_CLASS, 'h-8 w-20 text-right tabular-nums')}
            value={days}
            onChange={(event) => setDays(event.target.value)}
            onKeyDown={enter}
            onBlur={() => {
              if (parsed === slip.dayHundredths) return;
              commit(
                parsed === null ? null : { dayHundredths: parsed },
                `Days are 0 to ${slip.periodDays}, like 5 or 5.5.`,
              );
            }}
          />
          <span className="text-xs text-muted-foreground">days</span>
          {parsed !== null && parsed !== slip.dayHundredths ? (
            <span className="text-xs tabular-nums text-muted-foreground">
              → {pesoText(payrollPayslipFigures({ ...slip, dayHundredths: parsed }, []).base)}
            </span>
          ) : null}
        </label>
        {problem ? (
          <span role="alert" className="text-xs text-destructive">
            {problem}
          </span>
        ) : null}
      </div>
    );
  }

  const parsedHours = parsePayrollHours(hours, slip.periodDays);
  const parsedOvertime = parsePayrollHours(overtime, slip.periodDays);
  const message = 'Hours are like 40, 40.5 or 40:30.';
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5">
          <input
            inputMode="decimal"
            aria-label={`${slip.name}'s hours worked`}
            className={cn(INPUT_CLASS, 'h-8 w-20 text-right tabular-nums')}
            value={hours}
            onChange={(event) => setHours(event.target.value)}
            onKeyDown={enter}
            onBlur={() => {
              if (parsedHours === slip.hourMinutes) return;
              commit(parsedHours === null ? null : { hourMinutes: parsedHours }, message);
            }}
          />
          <span className="text-xs text-muted-foreground">hours</span>
        </label>
        <label className="flex items-center gap-1.5">
          <input
            inputMode="decimal"
            aria-label={`${slip.name}'s overtime hours`}
            className={cn(INPUT_CLASS, 'h-8 w-16 text-right tabular-nums')}
            value={overtime}
            onChange={(event) => setOvertime(event.target.value)}
            onKeyDown={enter}
            onBlur={() => {
              if (parsedOvertime === slip.overtimeMinutes) return;
              commit(parsedOvertime === null ? null : { overtimeMinutes: parsedOvertime }, message);
            }}
          />
          <span className="text-xs text-muted-foreground">
            OT ×{(slip.overtimeBp / 10_000).toFixed(2).replace(/0$/u, '')}
          </span>
        </label>
      </div>
      {problem ? (
        <span role="alert" className="text-xs text-destructive">
          {problem}
        </span>
      ) : null}
    </div>
  );
}

function AddPerson({
  options,
  busy,
  onAdd,
}: {
  options: readonly { id: string; name: string }[];
  busy: boolean;
  onAdd: (employeeId: string) => void;
}) {
  const [chosen, setChosen] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="payroll-add-person">
        Add somebody to this run
      </label>
      <select
        id="payroll-add-person"
        className={cn(INPUT_CLASS, 'w-auto min-w-48')}
        value={chosen}
        onChange={(event) => setChosen(event.target.value)}
      >
        <option value="">Add somebody to this run…</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={buttonClass('secondary')}
        disabled={!chosen || busy}
        onClick={() => {
          onAdd(chosen);
          setChosen('');
        }}
      >
        <Plus aria-hidden="true" className="size-4" />
        Add
      </button>
    </div>
  );
}

// ── step 2: additions & deductions ─────────────────────────────────────────

function LinesStep({
  run,
  editable,
  busy,
  change,
  payroll,
}: {
  run: PayrollRunView;
  editable: boolean;
  busy: boolean;
  change: Change;
  payroll: PayrollContext;
}) {
  if (run.payslips.length === 0) return <Empty>Nobody is on this run yet. Add people in Days & hours.</Empty>;
  return (
    <section aria-label="Additions and deductions" className="grid gap-3 @2xl:grid-cols-2">
      <datalist id="payroll-line-labels">
        {LINE_SUGGESTIONS.map((label) => (
          <option key={label} value={label} />
        ))}
      </datalist>
      {run.payslips.map((slip) => (
        <article key={slip.id} className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
          <header className="flex items-baseline justify-between gap-2">
            <h3 className="truncate font-medium">{slip.name}</h3>
            <span className="shrink-0 text-xs text-muted-foreground">
              Gross <span className="tabular-nums">{pesoText(slip.gross)}</span>
            </span>
          </header>
          {slip.lines.length === 0 ? (
            <p className="text-xs text-muted-foreground">No additions or deductions.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {slip.lines.map((line) => (
                <li key={line.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        'grid size-5 shrink-0 place-items-center rounded-full',
                        line.kind === 'addition'
                          ? 'bg-status-success text-status-success-foreground'
                          : 'bg-status-error text-status-error-foreground',
                      )}
                    >
                      {line.kind === 'addition' ? (
                        <Plus aria-hidden="true" className="size-3" />
                      ) : (
                        <Minus aria-hidden="true" className="size-3" />
                      )}
                    </span>
                    <span className="truncate">{line.label}</span>
                    {line.recurring ? <span className="text-xs text-muted-foreground">repeats</span> : null}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <span className="tabular-nums">
                      {line.kind === 'deduction' ? pesoText(-line.amount) : pesoText(line.amount)}
                    </span>
                    {editable ? (
                      <button
                        type="button"
                        aria-label={`Remove ${line.label}`}
                        className={buttonClass('ghost', 'sm')}
                        disabled={busy}
                        onClick={() =>
                          void change(
                            (ref) => payroll.client.removeLine(payroll.scope, ref, line.id),
                            'Could not remove it.',
                          )
                        }
                      >
                        <X aria-hidden="true" className="size-3.5" />
                      </button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {editable ? (
            <AddLine
              busy={busy}
              onAdd={(line) =>
                change((ref) => payroll.client.addLine(payroll.scope, ref, slip.id, line), 'Could not add the line.')
              }
            />
          ) : null}
          <footer
            className={cn(
              'flex justify-between border-t border-border pt-2 text-sm font-semibold',
              slip.net < 0 ? 'text-destructive' : null,
            )}
          >
            <span>Net pay</span>
            <span className="tabular-nums">{pesoText(slip.net)}</span>
          </footer>
        </article>
      ))}
    </section>
  );
}

/** One line: add or take, a name (suggested), an amount. */
function AddLine({
  busy,
  onAdd,
}: {
  busy: boolean;
  onAdd: (line: { kind: string; label: string; amount: number }) => Promise<unknown>;
}) {
  const [kind, setKind] = useState<'addition' | 'deduction'>('deduction');
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const pesos = parsePesos(amount);
    if (label.trim() === '') return setProblem('Name the line, like “SSS” or “Bonus”.');
    if (pesos === null || pesos <= 0) return setProblem('Type an amount above ₱0, like 450 or 1,250.50.');
    setProblem(null);
    const done = await onAdd({ kind, label: label.trim(), amount: pesos });
    if (done !== null) {
      setLabel('');
      setAmount('');
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <fieldset className="m-0 flex rounded-md border-0 bg-muted p-0.5">
          <legend className="sr-only">Adds or takes</legend>
          {(['addition', 'deduction'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={kind === option}
              aria-label={option === 'addition' ? 'Adds to pay' : 'Takes from pay'}
              onClick={() => setKind(option)}
              className={cn(
                'grid size-7 place-items-center rounded',
                kind === option ? 'bg-background shadow-sm' : 'text-muted-foreground',
              )}
            >
              {option === 'addition' ? (
                <Plus aria-hidden="true" className="size-3.5" />
              ) : (
                <Minus aria-hidden="true" className="size-3.5" />
              )}
            </button>
          ))}
        </fieldset>
        <input
          list="payroll-line-labels"
          aria-label="Line name"
          placeholder={kind === 'addition' ? 'Bonus, allowance…' : 'SSS, cash advance…'}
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
        <button type="submit" className={buttonClass('secondary', 'sm')} disabled={busy}>
          Add
        </button>
      </div>
      {problem ? (
        <span role="alert" className="text-xs text-destructive">
          {problem}
        </span>
      ) : null}
    </form>
  );
}

// ── step 3: review & finalize ──────────────────────────────────────────────

function ReviewStep({
  run,
  canFinalize,
  busy,
  change,
  payroll,
  onPrint,
}: {
  run: PayrollRunView;
  canFinalize: boolean;
  busy: boolean;
  change: Change;
  payroll: PayrollContext;
  onPrint: (slips: readonly PayrollPayslipView[]) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const notes = reviewNotes(run.payslips);
  const blocked = notes.some((note) => note.blocking);

  return (
    <section aria-label="Review" className="flex flex-col gap-3">
      {notes.length === 0 ? (
        <p className="flex items-center gap-2 rounded-md bg-status-success px-3 py-2 text-sm text-status-success-foreground">
          <CheckCircle2 aria-hidden="true" className="size-4" />
          Everything looks ready.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {notes.map((note) => (
            <li
              key={note.key}
              className={cn(
                'flex items-start gap-2 rounded-md px-3 py-2 text-sm',
                note.blocking
                  ? 'bg-status-error text-status-error-foreground'
                  : 'bg-status-warning text-status-warning-foreground',
              )}
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {note.text}
            </li>
          ))}
        </ul>
      )}

      <PayslipTable payslips={run.payslips} onPrint={onPrint} />

      <div className="flex flex-col items-end gap-1">
        {canFinalize ? (
          <button
            type="button"
            className={buttonClass('primary')}
            disabled={busy || blocked}
            onClick={() => setConfirming(true)}
          >
            <Lock aria-hidden="true" className="size-4" />
            Finalize run
          </button>
        ) : (
          <p className="text-sm text-muted-foreground">
            Somebody with “Finalize payroll” freezes the run when it is ready.
          </p>
        )}
        {blocked && canFinalize ? (
          <p className="text-xs text-muted-foreground">Fix the red items above first.</p>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirming}
        title="Finalize this run?"
        description={`The numbers freeze, so payslips can be printed: ${pesoText(run.net)} net for ${run.people === 1 ? '1 person' : `${run.people} people`}. Until it is paid you can still reopen it.`}
        confirmLabel="Finalize"
        pending={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void change((ref) => payroll.client.finalize(payroll.scope, ref), 'Could not finalize the run.');
        }}
      />
    </section>
  );
}

/** Every payslip's figures, and the run's totals underneath. */
function PayslipTable({
  payslips,
  onPrint,
}: {
  payslips: readonly PayrollPayslipView[];
  onPrint: (slips: readonly PayrollPayslipView[]) => void;
}) {
  if (payslips.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[36rem] text-sm">
        <thead className="bg-muted/60 text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Person</th>
            <th className="px-3 py-2 text-left font-medium">Worked</th>
            <th className="px-3 py-2 text-right font-medium">Gross</th>
            <th className="px-3 py-2 text-right font-medium">Additions</th>
            <th className="px-3 py-2 text-right font-medium">Deductions</th>
            <th className="px-3 py-2 text-right font-medium">Net</th>
            <th className="w-10 px-1 py-2" aria-label="Print" />
          </tr>
        </thead>
        <tbody>
          {payslips.map((slip) => (
            <tr key={slip.id} className="border-t border-border">
              <td className="px-3 py-2 font-medium">{slip.name}</td>
              <td className="px-3 py-2 text-muted-foreground">{workText(slip)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{pesoText(slip.gross)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{pesoText(slip.additions)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{pesoText(-slip.deductions)}</td>
              <td
                className={cn(
                  'px-3 py-2 text-right font-semibold tabular-nums',
                  slip.net < 0 ? 'text-destructive' : null,
                )}
              >
                {pesoText(slip.net)}
              </td>
              <td className="px-1 py-2">
                <button
                  type="button"
                  aria-label={`Print ${slip.name}'s payslip`}
                  className={buttonClass('ghost', 'sm')}
                  onClick={() => onPrint([slip])}
                >
                  <Printer aria-hidden="true" className="size-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── paying (#288) ───────────────────────────────────────────────────────────

/**
 * Whether a PAID run is in the books, with why not and the next step: "Post
 * to books" for a run the books missed (refused, unreachable, or connected
 * since).
 */
function BooksBanner({
  run,
  canPay,
  busy,
  payroll,
  onDone,
  onError,
}: {
  run: PayrollRunView;
  canPay: boolean;
  busy: boolean;
  payroll: PayrollContext;
  onDone: () => void;
  onError: (message: string | null) => void;
}) {
  const [posting, setPosting] = useState(false);
  const chip = booksChip(run);
  if (!chip) return null;
  const paidLine = run.paidAt
    ? `Paid from ${PAYROLL_PLACE_LABELS[run.paidPlace ?? 'cash'].toLowerCase()} on ${payrollDayText(run.payDay, true)}.`
    : '';
  const postable = canPay && run.booksConnected && run.booksState !== 'posted';
  const note =
    run.booksState === 'posted'
      ? `${pesoText(run.net)} is recorded in the books as payroll.`
      : run.booksState === 'not_connected'
        ? run.booksConnected
          ? 'The books were not connected when it was paid. Post it to them now.'
          : 'There are no books in this workspace, so nothing was recorded in them.'
        : (run.booksNote ?? 'The books did not get it.');
  return (
    <div
      role="status"
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-sm',
        run.booksState === 'not_posted'
          ? 'bg-status-error text-status-error-foreground'
          : 'bg-muted text-muted-foreground',
      )}
    >
      <span className="flex flex-wrap items-center gap-2">
        <StatusChip label={chip.label} tone={chip.tone} />
        <span>
          {paidLine} {note}
        </span>
      </span>
      {postable ? (
        <button
          type="button"
          className={buttonClass('secondary', 'sm')}
          disabled={busy || posting}
          onClick={async () => {
            setPosting(true);
            onError(null);
            try {
              await payroll.client.postToBooks(payroll.scope, run.id);
            } catch (caught) {
              onError(caught instanceof Error ? caught.message : 'Could not post it to the books.');
            } finally {
              setPosting(false);
              onDone();
            }
          }}
        >
          <BookCheck aria-hidden="true" className="size-3.5" />
          {posting ? 'Posting…' : 'Post to books'}
        </button>
      ) : null}
    </div>
  );
}

/**
 * THE LAST STEP: mark a finalized run paid — where the money came from and
 * on which day — with a confirmation that says exactly what happens in the
 * books. A day the books are closed on shows the first open day, with a
 * button to use it.
 */
function PayStep({
  run,
  today,
  busy,
  change,
  payroll,
}: {
  run: PayrollRunView;
  today: string;
  busy: boolean;
  change: Change;
  payroll: PayrollContext;
}) {
  const [place, setPlace] = useState<PayrollPlace>('cash');
  const [payDay, setPayDay] = useState(() => (run.payDay <= today ? run.payDay : today));
  const [confirming, setConfirming] = useState(false);
  const open = run.booksFirstOpenDay;
  const closed = open !== null && payDay < open;
  const future = payDay > today;
  const early = payDay < run.periodFrom;
  const blocked = closed || future || early || !payDay;
  const where = PAYROLL_PLACE_LABELS[place].toLowerCase();
  return (
    <section
      aria-labelledby="payroll-pay"
      className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3"
    >
      <h3 id="payroll-pay" className="flex items-center gap-2 font-semibold">
        <Wallet aria-hidden="true" className="size-4" />
        Pay
      </h3>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Paid from</span>
          <Tabs
            label="Paid from"
            tabs={PAYROLL_PLACES.map((key) => ({ key, label: PAYROLL_PLACE_LABELS[key] }))}
            current={place}
            onChange={setPlace}
          />
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Pay day</span>
          <input
            type="date"
            className={cn(INPUT_CLASS, 'w-auto')}
            value={payDay}
            min={run.periodFrom}
            max={today}
            onChange={(event) => setPayDay(event.target.value)}
          />
        </label>
        <button
          type="button"
          className={buttonClass('primary')}
          disabled={busy || blocked}
          onClick={() => setConfirming(true)}
        >
          <Check aria-hidden="true" className="size-4" />
          Mark paid
        </button>
      </div>
      {closed && open ? (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          The books are closed on that day, because profit was already shared through it.
          <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => setPayDay(open)}>
            Use {payrollDayText(open, true)}
          </button>
        </p>
      ) : null}
      {future ? (
        <p role="alert" className="text-sm text-destructive">
          That day has not come yet. Mark it paid once the money has moved.
        </p>
      ) : null}
      {early ? (
        <p role="alert" className="text-sm text-destructive">
          Pay cannot be dated before the period starts.
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {run.booksConnected
          ? `This records ${pesoText(run.net)} paid from ${where} in the books, as payroll. Paid runs are corrected by voiding them, which undoes that entry.`
          : 'There are no books in this workspace, so only the run is marked paid.'}
      </p>
      <ConfirmDialog
        open={confirming}
        title={`Mark ${pesoText(run.net)} paid?`}
        description={
          run.booksConnected
            ? `This records ${pesoText(run.net)} paid from ${where} on ${payrollDayText(payDay, true)} in the books, as payroll for ${run.people === 1 ? '1 person' : `${run.people} people`}.`
            : `The run is marked paid from ${where} on ${payrollDayText(payDay, true)}. Nothing is recorded in the books: there are none here.`
        }
        confirmLabel="Mark paid"
        pending={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void change((ref) => payroll.client.pay(payroll.scope, ref, { place, payDay }), 'Could not mark it paid.');
        }}
      />
    </section>
  );
}

// ── a finalized, paid or voided run ─────────────────────────────────────────

function FrozenRun({
  run,
  canFinalize,
  busy,
  change,
  payroll,
  onOpenRun,
  onPrint,
}: {
  run: PayrollRunView;
  canFinalize: boolean;
  busy: boolean;
  change: Change;
  payroll: PayrollContext;
  onPrint: (slips: readonly PayrollPayslipView[]) => void;
  onOpenRun: (runId: string) => void;
}) {
  const [asking, setAsking] = useState<'void' | 'correct' | null>(null);
  const [reopening, setReopening] = useState(false);
  return (
    <section aria-label="Payslips" className="flex flex-col gap-3">
      <PayslipTable payslips={run.payslips} onPrint={onPrint} />
      {canFinalize && run.status !== 'voided' ? (
        <div className="flex flex-wrap justify-end gap-2">
          {run.status === 'finalized' ? (
            <button
              type="button"
              className={buttonClass('secondary')}
              disabled={busy}
              onClick={() => setReopening(true)}
            >
              <Undo2 aria-hidden="true" className="size-4" />
              Reopen
            </button>
          ) : null}
          <button
            type="button"
            className={buttonClass('secondary')}
            disabled={busy}
            onClick={() => setAsking('correct')}
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            Correct
          </button>
          <button type="button" className={buttonClass('danger')} disabled={busy} onClick={() => setAsking('void')}>
            Void
          </button>
        </div>
      ) : null}
      {canFinalize && run.status === 'finalized' ? (
        <p className="text-right text-xs text-muted-foreground">
          Reopen changes it in place (not paid yet). Correct voids it and makes a fixed copy. Void cancels it.
        </p>
      ) : null}

      <ConfirmDialog
        open={reopening}
        title="Reopen this run?"
        description="It goes back to a draft so the numbers can change. Payslips already printed may then differ — the run is marked as reopened."
        confirmLabel="Reopen"
        pending={busy}
        onCancel={() => setReopening(false)}
        onConfirm={() => {
          setReopening(false);
          void change((ref) => payroll.client.reopen(payroll.scope, ref), 'Could not reopen the run.');
        }}
      />
      <ReasonDialog
        open={asking !== null}
        kind={asking ?? 'void'}
        busy={busy}
        onClose={() => setAsking(null)}
        onConfirm={async (reason) => {
          const kind = asking;
          setAsking(null);
          if (kind === 'correct') {
            const copyId = await change(
              (ref) => payroll.client.correct(payroll.scope, ref, reason),
              'Could not correct the run.',
            );
            if (copyId) onOpenRun(copyId);
            return;
          }
          await change((ref) => payroll.client.voidRun(payroll.scope, ref, reason), 'Could not void the run.');
        }}
      />
    </section>
  );
}

function ReasonDialog({
  open,
  kind,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  kind: 'void' | 'correct';
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (open) setReason('');
  }, [open]);
  const ready = reason.trim().length >= 3;
  return (
    <Modal open={open} title={kind === 'void' ? 'Void this run?' : 'Correct this run?'} onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        {kind === 'void'
          ? 'It stays for the record but counts in no total, and its payslips stop counting as paid.'
          : 'It is voided and copied into a new draft with every payslip and line, so you fix only what was wrong.'}
      </p>
      <Field label="Why" hint="Kept with the run, for whoever looks later.">
        {(id, describedBy) => (
          <input
            id={id}
            aria-describedby={describedBy}
            // biome-ignore lint/a11y/noAutofocus: the dialog opens to type the reason.
            autoFocus
            maxLength={PAYROLL_REASON_MAX}
            className={INPUT_CLASS}
            placeholder={kind === 'void' ? 'Started by mistake' : 'Wrong rate for Ana'}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass('ghost')} onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className={buttonClass(kind === 'void' ? 'danger' : 'primary')}
          disabled={!ready || busy}
          onClick={() => onConfirm(reason.trim())}
        >
          {kind === 'void' ? 'Void run' : 'Void and copy'}
        </button>
      </div>
    </Modal>
  );
}

/** Who did what, newest first — folded away until wanted. Times in the WORKSPACE's zone. */
function RunHistory({ run, timeZone }: { run: PayrollRunView; timeZone: string }) {
  if (run.changes.length === 0) return null;
  return (
    <details className="rounded-lg border border-border p-3">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <History aria-hidden="true" className="size-4 text-muted-foreground" />
        History ({run.changes.length})
      </summary>
      <ol className="mt-2 flex flex-col gap-1.5">
        {run.changes.map((entry) => (
          <li key={entry.id} className="text-sm">
            <span className="text-xs text-muted-foreground">
              {new Date(entry.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone })} ·{' '}
              {entry.actorName}
            </span>
            <p>{entry.text}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}
