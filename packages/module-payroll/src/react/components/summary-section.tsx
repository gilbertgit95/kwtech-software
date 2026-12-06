'use client';

import { cn } from '@kwtech/web-ui/react';
import { Download } from 'lucide-react';
import { useCallback, useState } from 'react';
import { payrollDayText } from '../../domain/days.js';
import { pesoText } from '../../domain/money.js';
import { PAYROLL_FREQUENCY_LABELS, payrollPeriodText } from '../../domain/periods.js';
import type { PayrollOverviewView } from '../../types.js';
import { type PayrollContext, usePayrollData } from '../use-payroll.js';
import {
  SUMMARY_PRESETS,
  type SummaryPreset,
  summaryCsv,
  summaryFileName,
  summaryRange,
  summaryRangeText,
} from '../view/summary.js';
import { buttonClass, INPUT_CLASS } from './controls.js';
import { Alert, Empty, StatusChip, Tabs } from './layout.js';

/**
 * What payroll came to over a range (#287): totals, then by person and by
 * run, counted by PAY DAY (a finalized run not paid yet by its period's end,
 * marked so). Export CSV writes exactly what is on screen.
 */
export function SummarySection({ payroll, overview }: { payroll: PayrollContext; overview: PayrollOverviewView }) {
  const [preset, setPreset] = useState<SummaryPreset | 'custom'>('this_month');
  const [range, setRange] = useState(() => summaryRange('this_month', overview.today));
  const [view, setView] = useState<'people' | 'runs'>('people');
  const load = useCallback(
    () => payroll.client.summary(payroll.scope, range.from, range.to),
    [payroll.client, payroll.scope, range.from, range.to],
  );
  const data = usePayrollData(payroll.scope, load, 'Could not add up payroll.');
  const summary = data.data;

  const choose = (key: SummaryPreset) => {
    setPreset(key);
    setRange(summaryRange(key, overview.today));
  };
  const exportCsv = () => {
    if (!summary) return;
    const url = URL.createObjectURL(new Blob([summaryCsv(summary)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = summaryFileName(summary);
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-labelledby="payroll-summary" className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="payroll-summary" className="text-base font-semibold tracking-tight">
            Summary
          </h2>
          <p className="text-xs text-muted-foreground">{summaryRangeText(range.from, range.to)} · counted by pay day</p>
        </div>
        <button type="button" className={buttonClass('secondary')} disabled={!summary} onClick={exportCsv}>
          <Download aria-hidden="true" className="size-4" />
          Export CSV
        </button>
      </header>

      <div className="flex flex-wrap items-end gap-2">
        <Tabs
          label="Range"
          tabs={[...SUMMARY_PRESETS, { key: 'custom' as const, label: 'Custom' }]}
          current={preset}
          onChange={(key) => (key === 'custom' ? setPreset('custom') : choose(key))}
        />
        {preset === 'custom' ? (
          <div className="flex items-center gap-1.5 text-sm">
            <label className="sr-only" htmlFor="payroll-summary-from">
              From
            </label>
            <input
              id="payroll-summary-from"
              type="date"
              className={cn(INPUT_CLASS, 'w-auto')}
              value={range.from}
              onChange={(event) =>
                event.target.value ? setRange((old) => ({ ...old, from: event.target.value })) : undefined
              }
            />
            <span className="text-muted-foreground">to</span>
            <label className="sr-only" htmlFor="payroll-summary-to">
              To
            </label>
            <input
              id="payroll-summary-to"
              type="date"
              className={cn(INPUT_CLASS, 'w-auto')}
              value={range.to}
              min={range.from}
              onChange={(event) =>
                event.target.value ? setRange((old) => ({ ...old, to: event.target.value })) : undefined
              }
            />
          </div>
        ) : null}
      </div>

      <Alert message={data.error} />
      {summary?.truncated ? (
        <p role="status" className="rounded-md bg-status-warning px-3 py-1.5 text-sm text-status-warning-foreground">
          This range holds more runs than one summary reads, so these totals are incomplete. Choose a shorter range.
        </p>
      ) : null}

      {!summary ? (
        <Empty>{data.loading ? 'Adding up…' : 'The summary could not be read.'}</Empty>
      ) : summary.runs === 0 ? (
        <Empty>No finalized or paid runs count in this range. Drafts and voided runs are never counted.</Empty>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
            {[
              { label: 'Gross', value: summary.gross },
              { label: 'Additions', value: summary.additions },
              { label: 'Deductions', value: -summary.deductions },
              { label: 'Net pay', value: summary.net, strong: true },
            ].map((cell) => (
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
              {summary.runs === 1 ? '1 run' : `${summary.runs} runs`} ·{' '}
              {summary.people === 1 ? '1 person' : `${summary.people} people`}
              {summary.unpaidNet !== 0 ? ` · ${pesoText(summary.unpaidNet)} of it not paid yet` : ''}
            </div>
          </dl>

          <Tabs
            label="Show"
            tabs={[
              { key: 'people' as const, label: 'By employee' },
              { key: 'runs' as const, label: 'By run' },
            ]}
            current={view}
            onChange={setView}
          />

          <div className="overflow-x-auto rounded-lg border border-border">
            {view === 'people' ? (
              <table className="w-full min-w-[32rem] text-sm">
                <thead className="bg-muted/60 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Employee</th>
                    <th className="px-3 py-2 text-right font-medium">Runs</th>
                    <th className="px-3 py-2 text-right font-medium">Gross</th>
                    <th className="px-3 py-2 text-right font-medium">Additions</th>
                    <th className="px-3 py-2 text-right font-medium">Deductions</th>
                    <th className="px-3 py-2 text-right font-medium">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byEmployee.map((person) => (
                    <tr key={person.employeeId} className="border-t border-border">
                      <td className="px-3 py-2 font-medium">{person.name}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{person.runs}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{pesoText(person.gross)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{pesoText(person.additions)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{pesoText(-person.deductions)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{pesoText(person.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[32rem] text-sm">
                <thead className="bg-muted/60 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Run</th>
                    <th className="px-3 py-2 text-left font-medium">Counted on</th>
                    <th className="px-3 py-2 text-right font-medium">People</th>
                    <th className="px-3 py-2 text-right font-medium">Gross</th>
                    <th className="px-3 py-2 text-right font-medium">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byRun.map((run) => (
                    <tr key={run.runId} className="border-t border-border">
                      <td className="px-3 py-2">
                        <span className="block font-medium">
                          {payrollPeriodText({ from: run.periodFrom, to: run.periodTo })}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {PAYROLL_FREQUENCY_LABELS[run.frequency]}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex flex-wrap items-center gap-1.5">
                          {payrollDayText(run.countedDay, true)}
                          {run.paid ? null : <StatusChip label="Not paid yet" tone="warning" />}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{run.people}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{pesoText(run.gross)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{pesoText(run.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </section>
  );
}
