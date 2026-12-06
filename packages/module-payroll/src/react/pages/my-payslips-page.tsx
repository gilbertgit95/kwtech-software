'use client';

import { cn, LIST_KEYS } from '@kwtech/web-ui/react';
import { ArrowLeft, Banknote, Printer, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { payrollDayText } from '../../domain/days.js';
import { pesoText } from '../../domain/money.js';
import type { PayrollMyPayslipsView, PayrollMyPayslipView } from '../../types.js';
import { buttonClass } from '../components/controls.js';
import { Alert, Empty, RowButton, StatusChip } from '../components/layout.js';
import { printHtml } from '../components/print-frame.js';
import { createPayrollClient, type PayrollClient } from '../payroll-client.js';
import { runTitle } from '../view/labels.js';
import { myPayslipChip, myPayslipYears, viewerTimeZone } from '../view/mine.js';
import { payslipsHtml } from '../view/payslip.js';

export interface MyPayslipsPageProps {
  organizationId: string | undefined;
  /** Injectable for tests; the real client otherwise. */
  client?: PayrollClient;
}

/**
 * "My payslips" (#289): the signed-in member's own payslips, from every
 * workspace of the organization — a list by year, each opening the payslip
 * exactly as it prints, with Print.
 *
 * ⚠ Personal, so times are in the VIEWER's zone (a page outside a workspace).
 * What is listed is the server's decision: the caller's own, nothing else.
 */
export function MyPayslipsPage({ organizationId, client: given }: MyPayslipsPageProps) {
  const client = useMemo(() => given ?? createPayrollClient(), [given]);
  const [view, setView] = useState<PayrollMyPayslipsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `nonce` is the "read again" signal (Refresh), not a value used.
  useEffect(() => {
    if (!organizationId) return;
    let cancelled = false;
    setLoading(true);
    client
      .myPayslips(organizationId)
      .then((loaded) => {
        if (cancelled) return;
        setView(loaded);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : 'Could not load your payslips.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [client, organizationId, nonce]);

  const print = useCallback((item: PayrollMyPayslipView) => printHtml(payslipHtml(item)), []);
  const years = useMemo(() => myPayslipYears(view?.items ?? []), [view]);
  const open = view?.items.find((item) => item.payslip.id === openId) ?? null;

  if (!organizationId) return <Alert message="Open an organization to see your payslips." />;

  return (
    <div className="@container mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Banknote aria-hidden="true" className="size-6 text-primary" />
            My payslips
          </h1>
          <p className="text-sm text-muted-foreground">
            Your pay from every branch of this organization. Only you can see this page’s payslips.
          </p>
        </div>
        <button
          type="button"
          className={buttonClass('secondary', 'sm')}
          disabled={loading}
          onClick={() => setNonce((value) => value + 1)}
        >
          <RefreshCw aria-hidden="true" className={cn('size-3.5', loading ? 'animate-spin' : null)} />
          Refresh
        </button>
      </header>

      <Alert message={error} onDismiss={() => setError(null)} />

      {open ? (
        <PayslipDetail item={open} onBack={() => setOpenId(null)} onPrint={() => print(open)} />
      ) : loading && !view ? (
        <Empty>Loading your payslips…</Empty>
      ) : years.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center">
          <Banknote aria-hidden="true" className="size-8 text-muted-foreground" />
          <p className="font-medium">No payslips yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            A payslip appears here once a payroll run you are on is finalized. If one is missing, ask whoever runs
            payroll to check that your CRM contact is linked to your account.
          </p>
        </div>
      ) : (
        <>
          {years.map((year) => (
            <section key={year.year} aria-labelledby={`payslips-${year.year}`} className="flex flex-col gap-2">
              <h2 id={`payslips-${year.year}`} className="flex items-baseline justify-between gap-2 px-1">
                <span className="text-sm font-semibold">{year.year}</span>
                <span className="text-xs text-muted-foreground tabular-nums">Paid {pesoText(year.paidNet)}</span>
              </h2>
              <ul className="flex flex-col gap-1.5" {...LIST_KEYS}>
                {year.items.map((item) => {
                  const chip = myPayslipChip(item);
                  return (
                    <li key={item.payslip.id}>
                      <RowButton selected={false} onClick={() => setOpenId(item.payslip.id)}>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-medium">{runTitle(item)}</span>
                          <span className="truncate text-xs text-muted-foreground">
                            {item.workspaceName ?? 'A workspace'} · pay day {payrollDayText(item.payDay, true)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="text-sm font-medium tabular-nums">{pesoText(item.payslip.net)}</span>
                          <StatusChip label={chip.label} tone={chip.tone} />
                        </span>
                      </RowButton>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {view?.truncated ? (
            <p className="text-xs text-muted-foreground">
              Only your most recent payslips are listed. Ask whoever runs payroll for older ones.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

/** One payslip, shown exactly as it prints: the same HTML, in a sandboxed frame. */
function PayslipDetail({
  item,
  onBack,
  onPrint,
}: {
  item: PayrollMyPayslipView;
  onBack: () => void;
  onPrint: () => void;
}) {
  const html = useMemo(() => payslipHtml(item), [item]);
  return (
    <section aria-labelledby="payslip-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={buttonClass('ghost', 'sm')} onClick={onBack}>
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          All payslips
        </button>
        <button type="button" className={buttonClass('primary', 'sm')} onClick={onPrint}>
          <Printer aria-hidden="true" className="size-3.5" />
          Print
        </button>
      </div>
      <h2 id="payslip-title" className="flex flex-wrap items-center gap-2 font-semibold">
        {runTitle(item)}
        <StatusChip label={myPayslipChip(item).label} tone={myPayslipChip(item).tone} />
      </h2>
      <p className="text-sm text-muted-foreground">
        {item.workspaceName ?? 'A workspace'} · net pay{' '}
        <span className="font-medium text-foreground">{pesoText(item.payslip.net)}</span>
      </p>
      {/* ⚠ sandbox with nothing allowed: the payslip is escaped HTML, and the frame runs no script either way. */}
      <iframe
        title={`Payslip for ${runTitle(item)}`}
        sandbox=""
        srcDoc={html}
        className="h-[36rem] w-full rounded-lg border border-border bg-white"
      />
    </section>
  );
}

/** The payslip as Payroll prints it (#287), headed with the workspace that paid it. */
function payslipHtml(item: PayrollMyPayslipView): string {
  return payslipsHtml(item, [item.payslip], {
    businessName: item.workspaceName ?? 'Payslip',
    timeZone: viewerTimeZone(),
    printedAt: new Date(),
  });
}
