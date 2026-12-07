'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { PAYROLL_OVERTIME_MAX_BP, PAYROLL_OVERTIME_MIN_BP } from '../../domain/pay.js';
import type { PayrollOverviewView } from '../../types.js';
import { type PayrollContext, usePayrollAction } from '../use-payroll.js';
import { WEEKDAY_NAMES } from '../view/labels.js';
import { buttonClass, Field, INPUT_CLASS } from './controls.js';
import { Alert } from './layout.js';

/**
 * The workspace's payroll settings (`payroll:finalize`): which day a pay
 * week starts on, and what overtime pays. Draft runs take a new overtime rate
 * on "Refresh rates"; finalized runs never change.
 */
export function SettingsSection({
  payroll,
  overview,
  onChanged,
}: {
  payroll: PayrollContext;
  overview: PayrollOverviewView;
  onChanged: () => void;
}) {
  const settings = overview.settings;
  const [weekStartsOn, setWeekStartsOn] = useState(settings.weekStartsOn);
  const [multiplier, setMultiplier] = useState(String(settings.overtimeBp / 10_000));
  const [saved, setSaved] = useState(false);
  const action = usePayrollAction();
  useEffect(() => {
    setWeekStartsOn(settings.weekStartsOn);
    setMultiplier(String(settings.overtimeBp / 10_000));
  }, [settings.weekStartsOn, settings.overtimeBp]);

  const bp = Math.round(Number(multiplier) * 10_000);
  const valid = Number.isFinite(bp) && bp >= PAYROLL_OVERTIME_MIN_BP && bp <= PAYROLL_OVERTIME_MAX_BP;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    if (!valid) return;
    const done = await action.run(
      () =>
        payroll.client.saveSettings(payroll.scope, { weekStartsOn, overtimeBp: bp, expectedVersion: settings.version }),
      'Could not save the settings.',
    );
    if (done) {
      setSaved(true);
      onChanged();
    }
  }

  // Left-aligned at Booking's settings width. A narrow centred form made Payroll look
  // thin beside the other sub-apps (#301); full width would stretch two inputs across the screen.
  return (
    <form onSubmit={(event) => void submit(event)} className="flex w-full max-w-3xl flex-col gap-4">
      <h2 className="text-base font-semibold tracking-tight">Payroll settings</h2>
      <Field label="Pay weeks start on" hint="Every weekly run covers seven days from this day.">
        {(id, describedBy) => (
          <select
            id={id}
            aria-describedby={describedBy}
            className={INPUT_CLASS}
            value={weekStartsOn}
            onChange={(event) => setWeekStartsOn(Number(event.target.value))}
          >
            {WEEKDAY_NAMES.map((name, day) => (
              <option key={name} value={day}>
                {name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        label="Overtime pays (× the hourly rate)"
        hint="Between ×1 and ×3. 1.25 is the usual rate for ordinary days."
        error={valid ? null : 'Type a number between 1 and 3, like 1.25.'}
      >
        {(id, describedBy) => (
          <input
            id={id}
            inputMode="decimal"
            aria-describedby={describedBy}
            aria-invalid={valid ? undefined : true}
            className={INPUT_CLASS}
            value={multiplier}
            onChange={(event) => setMultiplier(event.target.value)}
          />
        )}
      </Field>
      <Alert message={action.error} onDismiss={action.dismissError} />
      {saved ? (
        <p role="status" className="text-sm text-status-success-foreground">
          Saved. Draft runs use the new overtime rate after “Refresh rates”.
        </p>
      ) : null}
      <div className="flex justify-end">
        <button type="submit" className={buttonClass('primary')} disabled={action.busy || !valid}>
          {action.busy ? 'Saving…' : 'Save settings'}
        </button>
      </div>
    </form>
  );
}
