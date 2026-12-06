'use client';

import { cn, LIST_KEYS } from '@kwtech/web-ui/react';
import { CalendarRange, ChevronLeft, ChevronRight, Plus, UserPlus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { payrollDayText } from '../../domain/days.js';
import { pesoText } from '../../domain/money.js';
import { payrollCoverage } from '../../domain/pay.js';
import {
  nextPayrollPeriod,
  PAYROLL_FREQUENCIES,
  PAYROLL_FREQUENCY_LABELS,
  payrollPeriodText,
  previousPayrollPeriod,
} from '../../domain/periods.js';
import type { PayrollFrequency, PayrollOverviewView, PayrollPeriod } from '../../types.js';
import type { PayrollContext } from '../use-payroll.js';
import { usePayrollAction } from '../use-payroll.js';
import { booksChip, frequenciesInUse, runChip, runTitle, suggestedPeriod } from '../view/labels.js';
import { buttonClass, Modal } from './controls.js';
import { Alert, RowButton, StatusChip, Tabs } from './layout.js';

/**
 * The list of pay runs, newest period first, and "New run". An empty
 * workspace is led to its first step — add employees, then start a run.
 */
export function RunsSection({
  payroll,
  overview,
  canPrepare,
  onOpenRun,
  onOpenEmployees,
  onChanged,
}: {
  payroll: PayrollContext;
  overview: PayrollOverviewView;
  canPrepare: boolean;
  onOpenRun: (runId: string) => void;
  onOpenEmployees: () => void;
  onChanged: () => void;
}) {
  const [creating, setCreating] = useState(false);

  if (overview.employees.length === 0) {
    return (
      <EmptyState
        title="No employees yet"
        text="Payroll pays people from your CRM. Add the people you pay, with how and how often, then start a run."
        action={
          canPrepare ? (
            <button type="button" className={buttonClass('primary')} onClick={onOpenEmployees}>
              <UserPlus aria-hidden="true" className="size-4" />
              Add employees
            </button>
          ) : (
            <p className="text-xs text-muted-foreground">Somebody with “Prepare payroll” adds them.</p>
          )
        }
      />
    );
  }

  return (
    <section aria-labelledby="payroll-runs" className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="payroll-runs" className="text-base font-semibold tracking-tight">
          Pay runs
        </h2>
        {canPrepare ? (
          <button type="button" className={buttonClass('primary')} onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" />
            New run
          </button>
        ) : null}
      </header>

      {overview.runs.length === 0 ? (
        <EmptyState
          title="No runs yet"
          text="A run pays everybody of one frequency for one period: you enter days and hours, add or take amounts, check it, then finalize."
          action={
            canPrepare ? (
              <button type="button" className={buttonClass('primary')} onClick={() => setCreating(true)}>
                <Plus aria-hidden="true" className="size-4" />
                Start the first run
              </button>
            ) : null
          }
        />
      ) : (
        <ul className="flex flex-col gap-1.5" {...LIST_KEYS}>
          {overview.runs.map((run) => {
            const chip = runChip(run);
            return (
              <li key={run.id}>
                <RowButton selected={false} onClick={() => onOpenRun(run.id)}>
                  <span className="flex min-w-0 flex-col">
                    <span
                      className={cn('truncate font-medium', run.status === 'voided' ? 'line-through opacity-70' : null)}
                    >
                      {runTitle(run)}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {run.people === 1 ? '1 person' : `${run.people} people`} · pay day{' '}
                      {payrollDayText(run.payDay, true)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="hidden text-sm font-medium tabular-nums @sm:inline">{pesoText(run.net)}</span>
                    {booksChip(run) ? (
                      <span className="hidden @md:inline-flex">
                        <StatusChip label={booksChip(run)?.label ?? ''} tone={booksChip(run)?.tone ?? 'neutral'} />
                      </span>
                    ) : null}
                    <StatusChip label={chip.label} tone={chip.tone} />
                  </span>
                </RowButton>
              </li>
            );
          })}
        </ul>
      )}

      <NewRunDialog
        open={creating}
        payroll={payroll}
        overview={overview}
        onClose={() => setCreating(false)}
        onCreated={(runId) => {
          setCreating(false);
          onChanged();
          onOpenRun(runId);
        }}
      />
    </section>
  );
}

/** A friendly empty screen: what this is, and the one next step. */
export function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
        <CalendarRange aria-hidden="true" className="size-5" />
      </span>
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      <p className="text-sm text-muted-foreground">{text}</p>
      {action ?? null}
    </div>
  );
}

/**
 * Starting a run: the frequency, then the period — suggested as the one after
 * the latest run, with ‹ › to move — and who will be on it, before anything
 * is created.
 */
function NewRunDialog({
  open,
  payroll,
  overview,
  onClose,
  onCreated,
}: {
  open: boolean;
  payroll: PayrollContext;
  overview: PayrollOverviewView;
  onClose: () => void;
  onCreated: (runId: string) => void;
}) {
  const used = useMemo(() => frequenciesInUse(overview.employees), [overview.employees]);
  const [frequency, setFrequency] = useState<PayrollFrequency>(used[0] ?? 'semi_monthly');
  const weekStartsOn = overview.settings.weekStartsOn;
  const [period, setPeriod] = useState<PayrollPeriod>(() =>
    suggestedPeriod(frequency, overview.runs, overview.today, weekStartsOn),
  );
  const action = usePayrollAction();

  useEffect(() => {
    if (!open) return;
    const first = used[0] ?? 'semi_monthly';
    setFrequency(first);
    setPeriod(suggestedPeriod(first, overview.runs, overview.today, weekStartsOn));
    action.dismissError();
  }, [open, used, overview.runs, overview.today, weekStartsOn, action.dismissError]);

  const people = overview.employees.filter(
    (employee) =>
      employee.frequency === frequency &&
      payrollCoverage(period, {
        startDay: employee.startDay,
        endDay: employee.endDay,
        frequencySince: employee.frequencySince,
      }) !== null,
  );
  const taken = overview.runs.some(
    (run) => run.frequency === frequency && run.periodFrom === period.from && run.status !== 'voided',
  );

  async function create() {
    const runId = await action.run(
      () => payroll.client.createRun(payroll.scope, frequency, period.from),
      'Could not start the run.',
    );
    if (runId) onCreated(runId);
  }

  return (
    <Modal open={open} title="New pay run" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">How often</span>
          <Tabs
            label="How often"
            tabs={PAYROLL_FREQUENCIES.map((key) => ({ key, label: PAYROLL_FREQUENCY_LABELS[key] }))}
            current={frequency}
            onChange={(key) => {
              setFrequency(key);
              setPeriod(suggestedPeriod(key, overview.runs, overview.today, weekStartsOn));
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Period</span>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-background p-1">
            <button
              type="button"
              aria-label="Previous period"
              className={buttonClass('ghost')}
              onClick={() => setPeriod(previousPayrollPeriod(period, weekStartsOn))}
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </button>
            <span className="flex-1 text-center text-sm font-semibold tabular-nums" aria-live="polite">
              {payrollPeriodText(period)}
            </span>
            <button
              type="button"
              aria-label="Next period"
              className={buttonClass('ghost')}
              onClick={() => setPeriod(nextPayrollPeriod(period, weekStartsOn))}
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>

        <div className="rounded-lg bg-muted/60 p-3 text-sm">
          {taken ? (
            <p className="text-status-warning-foreground">
              There is already a run for this period. Open it from the list, or choose another period.
            </p>
          ) : people.length === 0 ? (
            <p className="text-muted-foreground">
              Nobody paid {PAYROLL_FREQUENCY_LABELS[frequency].toLowerCase()} is employed in this period. You can still
              start it and add people later.
            </p>
          ) : (
            <>
              <p className="font-medium">
                {people.length === 1 ? '1 person' : `${people.length} people`} will be on it
              </p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {people.map((one) => one.name).join(', ')}
              </p>
            </>
          )}
        </div>

        <Alert message={action.error} onDismiss={action.dismissError} />
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass('ghost')} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={buttonClass('primary')}
            disabled={action.busy || taken}
            onClick={() => void create()}
          >
            {action.busy ? 'Starting…' : 'Start run'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
