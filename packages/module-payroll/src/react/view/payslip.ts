import { payrollDayText } from '../../domain/days.js';
import { pesoText } from '../../domain/money.js';
import { payrollPeriodText } from '../../domain/periods.js';
import type { PayrollPayslipView, PayrollRunView } from '../../types.js';
import { rateText, workText } from './labels.js';

/**
 * PRINTED PAYSLIPS (#287) — one page each, from the browser. Pure: the HTML
 * is built here and tested, and `print-frame.ts` only hands it to the printer.
 *
 * - **Earnings and deductions side by side, net pay large**, the business's
 *   name at the top: what an employee checks first.
 * - **A draft prints with DRAFT across it** (decided 2026-12-06, #287): a
 *   preparer checks the numbers on paper before finalizing, and nobody can
 *   mistake that sheet for a payslip.
 * - **The time it was finalized is printed small at the bottom**, so a copy
 *   printed before a reopen can be told apart from the final one.
 *
 * ⚠ EVERY VALUE IS ESCAPED: names and line labels are typed by people.
 */

export interface PayslipPrintOptions {
  businessName: string;
  /** The workspace's zone, for the finalized and printed times. */
  timeZone: string;
  printedAt: Date;
}

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/gu, (char) => ESCAPES[char] ?? char);
}

function timeText(iso: string | Date, timeZone: string): string {
  return new Date(iso).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone });
}

function row(label: string, amount: string, strong = false): string {
  const tag = strong ? 'th' : 'td';
  return `<tr><${tag}>${escapeHtml(label)}</${tag}><${tag} class="n">${amount}</${tag}></tr>`;
}

/** One payslip's page. */
export function payslipPage(
  run: Pick<PayrollRunView, 'status' | 'periodFrom' | 'periodTo' | 'payDay' | 'finalizedAt' | 'reopened'>,
  slip: PayrollPayslipView,
  options: PayslipPrintOptions,
): string {
  const earnings = [
    row(slip.basis === 'salary' ? 'Basic pay' : `Basic pay · ${workText(slip)}`, pesoText(slip.base)),
    ...(slip.overtime > 0 ? [row('Overtime', pesoText(slip.overtime))] : []),
    ...slip.lines.filter((line) => line.kind === 'addition').map((line) => row(line.label, pesoText(line.amount))),
  ];
  const deductions = slip.lines
    .filter((line) => line.kind === 'deduction')
    .map((line) => row(line.label, pesoText(line.amount)));
  const final = run.status !== 'draft' && run.finalizedAt;
  return `<section class="slip">
  ${run.status === 'draft' ? '<div class="draft" aria-hidden="true">DRAFT</div>' : ''}
  ${run.status === 'voided' ? '<div class="draft" aria-hidden="true">VOID</div>' : ''}
  <header>
    <div class="biz">${escapeHtml(options.businessName)}</div>
    <h1>Payslip</h1>
  </header>
  <dl class="who">
    <div><dt>Employee</dt><dd><strong>${escapeHtml(slip.name)}</strong>${slip.position ? ` · ${escapeHtml(slip.position)}` : ''}</dd></div>
    <div><dt>Pay period</dt><dd>${escapeHtml(payrollPeriodText({ from: run.periodFrom, to: run.periodTo }))}</dd></div>
    <div><dt>Pay day</dt><dd>${escapeHtml(payrollDayText(run.payDay, true))}</dd></div>
    <div><dt>Rate</dt><dd>${escapeHtml(rateText(slip))}</dd></div>
  </dl>
  ${slip.prorationNote ? `<p class="note">${escapeHtml(slip.prorationNote)}</p>` : ''}
  <div class="cols">
    <table><caption>Earnings</caption><tbody>${earnings.join('')}</tbody>
      <tfoot>${row('Total earnings', pesoText(slip.gross + slip.additions), true)}</tfoot></table>
    <table><caption>Deductions</caption><tbody>${deductions.length > 0 ? deductions.join('') : '<tr><td class="none" colspan="2">None</td></tr>'}</tbody>
      <tfoot>${row('Total deductions', pesoText(slip.deductions), true)}</tfoot></table>
  </div>
  <div class="net"><span>Net pay</span><strong>${pesoText(slip.net)}</strong></div>
  <footer>
    <span>${final ? `Finalized ${escapeHtml(timeText(final, options.timeZone))}${run.reopened > 0 ? ' (after a reopen)' : ''}` : 'Not final — the numbers may still change.'}</span>
    <span>Printed ${escapeHtml(timeText(options.printedAt, options.timeZone))}</span>
  </footer>
</section>`;
}

/** A whole document: the payslips given, one per page. */
export function payslipsHtml(
  run: Pick<PayrollRunView, 'status' | 'periodFrom' | 'periodTo' | 'payDay' | 'finalizedAt' | 'reopened'>,
  payslips: readonly PayrollPayslipView[],
  options: PayslipPrintOptions,
): string {
  const title = payslips.length === 1 ? `Payslip — ${payslips[0]?.name ?? ''}` : 'Payslips';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${PAYSLIP_CSS}</style></head><body>${payslips
    .map((slip) => payslipPage(run, slip, options))
    .join('')}</body></html>`;
}

/** Print styles: A4 or Letter, black on white, one payslip a page. */
const PAYSLIP_CSS = `
@page { size: auto; margin: 14mm; }
* { box-sizing: border-box; }
body { margin: 0; font: 11pt/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #111; }
.slip { position: relative; page-break-after: always; break-after: page; max-width: 180mm; margin: 0 auto; }
.slip:last-child { page-break-after: auto; break-after: auto; }
.draft { position: absolute; inset: 30% 0 auto; text-align: center; font-size: 96pt; font-weight: 800; color: rgba(0,0,0,.08); transform: rotate(-20deg); pointer-events: none; }
header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #111; padding-bottom: 6pt; }
.biz { font-size: 14pt; font-weight: 700; }
h1 { margin: 0; font-size: 12pt; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: #555; }
.who { display: grid; grid-template-columns: 1fr 1fr; gap: 6pt 16pt; margin: 10pt 0; }
.who dt { font-size: 8.5pt; color: #666; text-transform: uppercase; letter-spacing: .04em; }
.who dd { margin: 0; }
.note { margin: 0 0 8pt; font-size: 9.5pt; color: #444; font-style: italic; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 16pt; }
table { width: 100%; border-collapse: collapse; }
caption { text-align: left; font-weight: 700; padding-bottom: 4pt; border-bottom: 1px solid #999; }
td, th { padding: 3pt 0; text-align: left; vertical-align: top; }
td.n, th.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; padding-left: 8pt; }
tfoot th { border-top: 1px solid #999; }
.none { color: #888; }
.net { display: flex; justify-content: space-between; align-items: baseline; margin-top: 14pt; padding: 8pt 10pt; border: 2px solid #111; border-radius: 4pt; }
.net span { font-weight: 600; }
.net strong { font-size: 20pt; font-variant-numeric: tabular-nums; }
footer { display: flex; justify-content: space-between; margin-top: 12pt; font-size: 8pt; color: #777; }
`;
