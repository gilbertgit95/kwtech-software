'use client';

import type { AppProps } from '@kwtech/module-kit';
import { useHoldsFeature } from '@kwtech/module-kit/react';
import { Banknote, ChartColumn, type LucideIcon, Settings, Users } from 'lucide-react';
import { useCallback, useState } from 'react';
import { PAYROLL_FEATURE } from '../feature-keys.js';
import { EmployeesSection } from './components/employees-section.js';
import { Alert, Empty, SectionBar } from './components/layout.js';
import { RunView } from './components/run-view.js';
import { RunsSection } from './components/runs-section.js';
import { SettingsSection } from './components/settings-section.js';
import { SummarySection } from './components/summary-section.js';
import type { PayrollClient } from './payroll-client.js';
import { usePayrollContext, usePayrollData } from './use-payroll.js';

type Section = 'runs' | 'employees' | 'summary' | 'settings';

/**
 * Payroll as a SUB-APP on the workspace's Apps page (#283, #286).
 *
 * - Laid out by the BOX's width (`@container`), never the viewport's: a grid
 *   cell is narrow on a wide screen.
 * - Which section, and which run, is open is this component's own state,
 *   never a URL: a link would leave the Apps page.
 * - Controls show only to somebody holding their key; hiding is cosmetic —
 *   the API refuses too, saying why.
 */
export function PayrollApp({ organizationId, workspaceId, client }: AppProps & { client?: PayrollClient }) {
  const payroll = usePayrollContext(organizationId, workspaceId, client ? { client } : {});
  const canPrepare = useHoldsFeature(PAYROLL_FEATURE.prepare);
  const canFinalize = useHoldsFeature(PAYROLL_FEATURE.finalize);
  const canPay = useHoldsFeature(PAYROLL_FEATURE.pay);
  const load = useCallback(() => payroll.client.overview(payroll.scope), [payroll.client, payroll.scope]);
  const overview = usePayrollData(payroll.scope, load, 'Could not load payroll.');
  const [section, setSection] = useState<Section>('runs');
  const [openRunId, setOpenRunId] = useState<string | null>(null);
  const reload = () => void overview.reload();

  const drafts = overview.data?.runs.filter((run) => run.status === 'draft').length ?? 0;
  const sections: { key: Section; label: string; icon: LucideIcon; badge?: number }[] = [
    { key: 'runs', label: 'Pay runs', icon: Banknote, badge: drafts },
    { key: 'employees', label: 'Employees', icon: Users },
    { key: 'summary', label: 'Summary', icon: ChartColumn },
    ...(canFinalize ? [{ key: 'settings' as const, label: 'Settings', icon: Settings }] : []),
  ];
  const view = overview.data;

  return (
    <div className="@container flex h-full min-h-0 w-full flex-col gap-3 p-3 text-foreground">
      <SectionBar
        label="Payroll"
        sections={sections}
        current={section}
        onChange={(key) => {
          setSection(key);
          setOpenRunId(null);
        }}
      >
        {!payroll.live ? 'Not live — other people’s changes show when you reload.' : null}
      </SectionBar>

      <Alert message={overview.error} />
      {view?.crmUnavailable ? (
        <p role="status" className="rounded-md bg-status-warning px-3 py-1.5 text-sm text-status-warning-foreground">
          The CRM cannot be reached right now: names are shown as they were saved, and nobody new can be added.
        </p>
      ) : null}
      {view === null ? (
        <Empty>{overview.loading ? 'Loading payroll…' : 'Payroll could not be opened.'}</Empty>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {section === 'runs' && openRunId ? (
            <RunView
              payroll={payroll}
              overview={view}
              runId={openRunId}
              canPrepare={canPrepare}
              canFinalize={canFinalize}
              canPay={canPay}
              onBack={() => setOpenRunId(null)}
              onOpenRun={setOpenRunId}
              onChanged={reload}
            />
          ) : null}
          {section === 'runs' && !openRunId ? (
            <RunsSection
              payroll={payroll}
              overview={view}
              canPrepare={canPrepare}
              onOpenRun={setOpenRunId}
              onOpenEmployees={() => setSection('employees')}
              onChanged={reload}
            />
          ) : null}
          {section === 'employees' ? (
            <EmployeesSection payroll={payroll} overview={view} canPrepare={canPrepare} onChanged={reload} />
          ) : null}
          {section === 'summary' ? <SummarySection payroll={payroll} overview={view} /> : null}
          {section === 'settings' && canFinalize ? (
            <SettingsSection payroll={payroll} overview={view} onChanged={reload} />
          ) : null}
        </div>
      )}
    </div>
  );
}
