# @kwtech/module-payroll

Paying a workspace's staff, run as a **sub-app** on the workspace's Apps page
(`module-app-hub`). Employees are the organization's **CRM contacts** with pay
settings: a salary, a daily rate or an hourly rate, paid weekly, twice a month
or monthly. Pay is worked out in **runs**, one period of one frequency, drafted
step by step, then finalized. The prefix is `payroll` (`payroll:*` keys, app
key `payroll`, `Payroll*` models, `payroll_*` tables).

The spec and its phases: issue #283 (phase 2, this module's core, is #286).
The decisions: PLAN §13, 2026-12-06. What is left out: PLAN §12.155–§12.160.

## In a Next.js app

```ts
// apps/web-app/src/modules.ts
import { payrollWebModule } from '@kwtech/module-payroll/react';
const FEATURE_MODULES = [..., payrollWebModule()];
```

One sub-app, `payroll` ("Payroll", icon `banknote`, order 55, gated on
`payroll:view`), component `PayrollApp`, with no route and no drawer entry. And
ONE page of its own, **My payslips** (#289), at
`/organizations/:organizationId/my-payslips` (`MY_PAYSLIPS_ROUTE`,
`myPayslipsHref`), in the drawer's Organization group behind
`payroll:view_own`.
Sections: **Pay runs**, **Employees**, **Summary**, and **Settings** for
`payroll:finalize`.

- **Pay runs** lists every pay run with a status chip (Draft, Reopened, Finalized,
  Paid, Voided). **New run** picks a frequency and a period (‹ › steps through
  them, suggesting the one after the latest run) and shows who will be on it.
- **A run** is a guided flow: **Days & hours** (a grid, one row a person, the
  fields their basis needs, gross worked out as they type and saved on leaving
  the field), **Additions & deductions** (per payslip, + or −, a name with
  suggestions, an amount), **Review & finalize** (what to check, red items
  block, then Finalize). A finalized run offers **Reopen** (not paid yet),
  **Correct** (void and copy) and **Void**, each asking why. The history is
  folded under the run.
- **Printing (#287):** **Print payslips** on a run prints every payslip, one
  per page, from the browser through a hidden frame (only the payslips print,
  never the Apps page); the printer icon on a row prints that one alone. The
  business's name on top, earnings and deductions side by side, net pay
  large, the proration note when it applies, and the time it was finalized
  small at the bottom, so a copy printed before a reopen can be told apart. A
  **draft prints with DRAFT across it**, to check on paper before finalizing;
  a voided run with VOID. The HTML is `src/react/view/payslip.ts`, escaped and
  tested.
- **Summary (#287)** adds up a range (This month, Last month, This year, Last
  year, or Custom, up to two years) **by pay day**: a paid run counts on its
  pay day, a finalized one not paid yet on its period's last day and is marked
  "Not paid yet"; drafts and voided runs never count. Totals, then **By
  employee** or **By run**, and **Export CSV** with the same numbers (pesos
  with two decimals, cells that start like a formula quoted). Past 400 runs or
  20,000 payslips it says the totals are incomplete (`truncated`).
- **Paying (#288):** a finalized run shows **Pay**: where the money came from
  (Cash, E-wallet, Bank) and the pay day (from the period's first day to
  today), then **Mark paid**, with a confirmation that says what is recorded
  ("This records ₱48,250.00 paid from cash … in the books"). A pay day the
  books are closed on is refused before anything is written, with a button to
  use the first open day. A paid run shows a books chip — **In the books**,
  **Not in the books** (with why) or **Books not connected** — and **Post to
  books** when the books missed it. Voiding or correcting a paid run voids its
  books entry first; refused when that day is closed (the fix then goes on the
  next run as a line).
- **My payslips (#289)** is the signed-in member's own payslips, from every
  workspace of the organization: grouped by year (with what was paid that
  year), each row the period, the workspace and the net pay, chipped **Paid**
  or **Not paid yet**. A row opens the payslip exactly as it prints (the same
  HTML, in a sandboxed frame) with **Print**. Times are in the viewer's zone.
  Empty, it says how a payslip gets there (a finalized run, and the CRM
  contact linked to their account).
- **Employees** adds people from the CRM through `ContactPicker` (or adds them
  to the CRM in the same step), with position, basis, frequency, rate, first
  and last day, and lines that repeat on every payslip.

Every change sends the run's `version`; a screen that fell behind is refused
and reloads. Times in the history are in the workspace's zone.

The user manual's chapter is `PAYROLL_MANUAL`, from `@kwtech/module-payroll/manual`
(`src/manual/`, one file per section, #311).

## In a NestJS app

```ts
payrollServerModule({
  prismaWriteProvider,          // ⚠ required: the write client, with $transaction
  contactDirectoryProvider,     // PAYROLL_CONTACT_DIRECTORY → the CRM (module-kit's ContactDirectory)
  peopleProvider,               // PAYROLL_PEOPLE → who each contact is (the CRM's account link)
  memberDirectoryProvider,      // PAYROLL_MEMBER_DIRECTORY → names for the history
  workspaceTimeZoneProvider,    // PAYROLL_WORKSPACE_TIME_ZONE
  limitCheckerProvider,         // PAYROLL_LIMIT_CHECKER → the plan's payroll:employees cap
  booksLedgerProvider,          // PAYROLL_BOOKS_LEDGER → the books, for paid runs (#288)
  workspaceDirectoryProvider,   // PAYROLL_WORKSPACE_DIRECTORY → workspace names on My payslips (#289)
  notifierProvider,             // PAYROLL_NOTIFIER → module-notification: "your payslip is ready" (#289)
  pubsubProvider,               // PAYROLL_PUBSUB → the app's one engine
  imports: [CRM_SERVER_MODULE.nestModule, BOOKS_SERVER_MODULE.nestModule, NOTIFICATION_SERVER_MODULE.nestModule],
  resolveActorId: (req) => resolvePrincipal(req)?.userId,
});
```

What unbound means, port by port:

| Port | Unbound |
|---|---|
| `PAYROLL_CONTACT_DIRECTORY` | nobody new can be added; names show as saved, with "the CRM can't be reached" |
| `PAYROLL_PEOPLE` | ⚠ **no run can be finalized** (`crm_unavailable`): a payslip must record who it is for |
| `PAYROLL_MEMBER_DIRECTORY` | the history says "A former member" |
| `PAYROLL_WORKSPACE_TIME_ZONE` | Asia/Manila |
| `PAYROLL_LIMIT_CHECKER` | the declared default cap, 10 |
| `PAYROLL_BOOKS_LEDGER` | no books: runs are paid and read "Books not connected"; Post to books records them once it is bound |
| `PAYROLL_WORKSPACE_DIRECTORY` | My payslips says "A workspace" |
| `PAYROLL_NOTIFIER` | nobody is told a payslip is ready; it is on My payslips all the same |
| `PAYROLL_PUBSUB` | not live; screens re-read on their own changes |

`PayrollContactService.relink(org, from, to)` is the CRM merge's step (#256):
it moves employees to the kept contact, and skips a workspace where the kept
contact already is an employee. Payslips keep the contact they were made for.

## Realtime

`payroll.changed`, ids only: `{ organizationId, workspaceId, runId, actorId }`.
`workspaceId: null` reaches every workspace of the organization (a CRM change).
The subscription `payrollEvents` is wrapped in `withCatchUp` and filtered per
workspace (`isPayrollEventFor`); the app debounces and re-reads.

## Vocabulary

- **Employee**: a CRM contact on this workspace's payroll, with basis,
  frequency, rate, first and last day. Ended, never deleted.
- **Run**: one frequency, one period (weekly from the workspace's week-start
  day; twice a month 1–15 and 16–end; monthly the calendar month), a pay day,
  and a status: `draft` → `finalized` → `paid`, or `voided`. A paid run has
  a place, a pay day and a **books state** (`posted`, `not_posted`,
  `not_connected`).
- **Payslip**: one person on one run. It stores the rate, the days it covers,
  the days or hours worked and every figure, on every change.
- **Line**: an addition or deduction on a payslip; a **recurring line** is
  copied onto every new payslip of that person.

## The domain entry point

`@kwtech/module-payroll` exports the pure rules: `payrollPeriodContaining`,
`payrollBasePay`, `payrollPayslipFigures`, `planFrequencySince`,
`checkRunFinalize`, `payrollCountedDay` and `payrollSummaryOf` and the rest, the money and quantity parsers
(`parsePesos`, `parsePayrollDays`, `parsePayrollHours`), the feature keys,
`PAYROLL_OPERATIONS` and `payrollRefusalMessage`.

## The rules that keep the numbers honest

- **Whole centavos**, days in hundredths, hours in minutes; rounded half up,
  once per figure. A salary covering part of a period is prorated by calendar
  days (and the preparer may override the amount; the change is logged, and
  flagged when somebody edits their own payslip).
- **One person, one live run per day.** Creating a run leaves off anybody
  already paid for those days, and finalizing checks again. A frequency change
  starts after the last day already on a run.
- **Finalized is frozen**: Reopen, Correct or Void, never edit. Finalizing
  records which member each payslip's contact is linked to, then; reopening
  clears it.
- **A negative net cannot be finalized**; the refusal names the person.
- **An archived contact** cannot be added, and is left off new runs.
- **My payslips follows the member RECORDED at finalize**, never today's CRM
  link: re-linking a contact shows the new account nothing from before. Drafts,
  reopened and voided runs are never shown. The guard proves the caller is a
  member holding `payroll:view_own`; the service returns only the caller's own
  (no argument names a person). Newest 250 (`PAYROLL_MY_PAYSLIPS_MAX`).
- **"Your payslip is ready"** goes to each recorded member when a run is
  PAID, after the commit and never failing it, and ⚠ never carries the amount
  (`payrollPayslipReadyTitle`).

## What it declares

| Key | Level | Guards |
|---|---|---|
| `payroll:view` | workspace | the overview, a run, the summary, the live stream |
| `payroll:prepare` | workspace | employees, recurring lines, drafts: people, days, hours, lines, rates, pay day |
| `payroll:finalize` (privileged) | workspace | finalize, reopen, void, correct, settings |
| `payroll:pay` (privileged) | workspace | mark paid, post to books |
| `payroll:view_own` | **organization** | My payslips (`myPayrollPayslips`, in `PayrollMineResolver`) |

Limit `payroll:employees` (plan, per workspace, default 10): people employed on
or after today. Presets: `payroll-preparer` (view, prepare) and
`payroll-manager` (every workspace key). The app gives `payroll-manager` to the
workspace admin and sells payroll on Pro and Custom; `payroll:view_own` goes to
every organization role (user, admin, owner) and is in **every plan**, so a
downgrade never takes away what somebody was paid.
