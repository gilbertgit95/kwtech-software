# @kwtech/module-basic-bookkeeping

A business's money per workspace, run as a **sub-app** on the workspace's Apps
page (`module-app-hub`): cash on hand, investors and their capital, profit
shares and payouts, money the business lends, and sales brought in from the
point of sale. The package is `module-basic-bookkeeping`; its prefix is `books`
(`books:*` keys, app key `books`, `Books*` models, `books_*` tables).

The plan and what v1 decided: `docs/BOOKKEEPING-PLAN.md` (§7). The decision:
PLAN §13, 2026-10-03.

## In a Next.js app

```ts
// apps/web-app/src/modules.ts
import { booksWebModule } from '@kwtech/module-basic-bookkeeping/react';
const FEATURE_MODULES = [..., booksWebModule()];
```

One sub-app, `books` ("Books", icon `wallet`, order 50, gated on `books:read`),
component `BooksApp`. No routes and no drawer entry. Sections: Overview, Money,
Investors, Loans, and Settings for `books:manage_investors`. The investors and
loans lists take ↑ ↓ and Enter (`LIST_KEYS` from `@kwtech/web-ui/react`, on the
list; `RowButton` is its choice).

**Loans** shows the loans one by one, or **By borrower**: one row per person
with total borrowed, paid and unpaid, how many loans (and how many are open)
and the last day anything moved, under a strip of the totals. The view picked is
remembered per device (`kwtech:books-loans-view` in localStorage), and its
rules are `src/react/view/loans.ts`. The overview
answers it (`borrowers`, from `borrowerTotals`), grouped by NAME — normalised
and lower-cased, as an investor's `nameKey` is — because a loan has no borrower
record: "Jun" and "jun" are one borrower, and two people with one name are
too. It groups the same `BOOKS_OVERVIEW_LOANS` (500) loans the list shows, and says so
when that many are reached, so its unpaid total is
`lentOutstanding`. A borrower's loan opens on the Loans view, where repayments
and lending more are recorded (issue #48).

**Lend money suggests the borrowers already recorded** (issue #167,
`BorrowerField`, rules in `src/react/view/borrower-suggestions.ts`):
- **When the list shows:** as soon as Borrower takes focus, before anything is
  typed. The most recently lent-to come first, each with what they owe, how many
  loans, and their contact.
- **Typing:** narrows the list by the same `borrowerKey` that groups "By
  borrower". A name that matches nobody is a new borrower.
- **Picking:** fills the name, and the contact only when its box is empty, so
  the loan joins theirs. A typed name that already is somebody says "Adds to
  Maria Cruz's loans."
- **How many:** at most 5 are drawn (`BORROWER_SUGGESTIONS_MAX`, the operator's
  number), with a line saying how many more there are. Typing searches them all.
- **Keys:** ↓ moves from the box into the list, Enter picks, and Esc closes the
  list, not the dialog.
- **Why not a `<datalist>`:** a browser shows one only once something is typed,
  and a phone often never shows it.
- **How it looks:** a dropdown floating under the box, over the fields below,
  not part of the form.
- **Not in Edit borrower:** renaming to an existing name there would merge two
  people's loans with one tap.

**Money** reads any run of days: quick periods (this month, last month, last 7
and 30 days, this year), or two days from `web-ui`'s `DatePicker` (given the
workspace's today), stepped with ← →. `booksEntries(fromDay, toDay)` answers
it, with `opening` the cash on hand the day before. Filters — words, kind,
place, money in or out, voided shown or hidden — run in the browser and only
hide lines: cash on hand after each line is the whole book's. The rules are
`src/react/view/money-tab.ts`, tested in `test/money-tab.test.ts`.

**Record money** on the Money tab also lists an **Investors** group (capital
in, payout, capital returned) to whoever holds `books:manage_investors`, with
a choice of current investor. It sends `recordBooksInvestorEntry`, checked as
the investor's own form checks it (`validateInvestorMoneyDraft` in
`src/react/view/forms.ts`). Reinvesting stays on the investor's page: no money
moves, so it has no place in the cash book's form.

Its chapter of the user manual, `BOOKS_MANUAL`, is exported from
`@kwtech/module-basic-bookkeeping/manual` (`src/manual/`, one file per tab, #311).

## In a NestJS app

```ts
booksServerModule({
  prismaProvider, prismaWriteProvider,          // BOOKS_PRISMA, BOOKS_PRISMA_WRITE
  accessCheckProvider,                          // BOOKS_ACCESS_CHECK
  memberDirectoryProvider,                      // BOOKS_MEMBER_DIRECTORY
  workspaceTimeZoneProvider,                    // BOOKS_WORKSPACE_TIME_ZONE
  imports: [POS_SERVER_MODULE.nestModule, CRM_SERVER_MODULE.nestModule],
  salesSourceProvider,                          // BOOKS_SALES_SOURCE
  contactDirectoryProvider,                     // BOOKS_CONTACT_DIRECTORY
  pubsubProvider,                               // BOOKS_PUBSUB
  resolveActorId,
})
```

Add `BOOKS_FEATURE_REGISTRY` to `MODULE_DECLARATIONS` in `seed/registry.ts`:
**the bindings are the guard.**

| Port | Asks | Unbound means |
|---|---|---|
| `BooksAccessCheck` | does this person hold a key (after the plan filter) | no: nobody may void an investor's entry |
| `BooksMemberDirectory` | names for who recorded and voided | nobody has a name ("a former member") |
| `BooksWorkspaceTimeZone` | the workspace's zone, for "today" | Asia/Manila, never UTC |
| `BooksSalesSource` | a POS's takings for some days: money kept per place, cost of goods, cost coverage, orders, truncated | there is no POS: sales are recorded by hand, and bringing them in is refused |
| `BooksContactDirectory` | the organization's CRM (module-kit's `ContactDirectory`): search, recently used, today's names, duplicates, add | nobody new can be picked (`crm_unavailable`); names show as saved, marked "current name unavailable" |
| `BooksPubSub` | the app's one engine | not live: screens see others' entries on reload |

The web server's adapters are in `apps/web-server/src/books/`. The sales source
calls the POS's own `PosReportService.takings`, so the books count sales exactly
as the POS dashboard does.

## Investors and borrowers are CRM contacts (#253)

Adding an investor and lending to somebody new pick a person from the
organization's CRM with web-ui's `ContactPicker` — "Mark (Personal)" or
"Mark (Company A)", or added on the spot — through the books' own operations
(`booksContacts`, `booksContactDuplicates`, `addBooksContact`, all
`books:record`). No CRM key is needed.

- **References and the values at the time**: an investor and a loan hold
  `crmContactId`, `crmCompanyId`, `crmDetailId`, and the name, company and
  number as they were (`name`/`companyName`/`contact`,
  `borrowerName`/`borrowerCompanyName`/`contact`). Screens show today's
  (`now`, one lookup per overview) and "was … at the time" beside them.
- **One investor per contact and company** in a workspace:
  `@@unique([workspaceId, crmContactId, crmCompanyKey])`, where
  `crmCompanyKey` is the company id or "" — so "Mark (Personal)" is counted
  once (a NULL company would slip through a plain unique). Names are no longer
  unique: two different Marks may both invest.
- **Borrowers group by contact** (`borrowerTotals`): two Marks are two
  borrowers, one Mark renamed is still one. A loan not linked yet groups by
  name, as before.
- **An edit keeps who it is**; picking somebody else on an investor or a loan
  corrects it, and is how a row from before the CRM is linked.
- **Moved on update** by the app's `crm:books-people` sync step (matched by
  phone or e-mail, then by the same name when exactly one contact has it, #264; same-name loans in one workspace, which the books
  already counted as one borrower, become one contact).

## Realtime

One trigger, `books.changed`, carrying `{ organizationId, workspaceId, change:
'books', actorId }`: no amounts and no names. A CRM change arrives as `change:
'contacts'` with `workspaceId` null, for every workspace of the organization
(the only event without a workspace; anything else without one reaches
nobody, `isBooksEventFor`). Published after the commit, never
failing the write. `booksEvents` sends `sync` first; every event makes a screen
read the overview again.

## Vocabulary

| Term | Means |
|---|---|
| entry | one movement in the ledger (`BooksEntry`). Never edited or deleted, only voided |
| place | where money is: `cash`, `ewallet`, `bank` (card payments land in the bank) |
| cash on hand | Σ money in − money out, per place, over live entries |
| capital | what an investor has in: put in + reinvested − returned |
| still owed | profit shared with an investor − paid out − reinvested. Negative is an advance |
| profit | sales − refunds − cost of goods − expenses, by entry day. Purchases, loans, capital, payouts, transfers and count adjustments are not in it |
| profit share | a period's profit split among current investors, by capital or agreed % |
| shared through | the last day whose profit was shared. What decides a share is closed on or before it |
| import | POS sales for a run of whole days: one `sales` entry per place, plus cost of goods |

| Kind | Direction | Operation (key) |
|---|---|---|
| `sales`, `adjustment_in`, `loan_repayment` | in | `recordBooksEntry` (`books:record`) |
| `expense`, `purchase`, `refund`, `adjustment_out` | out | `recordBooksEntry` (`books:record`) |
| `transfer` | between places | `recordBooksEntry` (`books:record`) |
| `loan_out` | out | `lendBooksMoney` (`books:record`) |
| `capital` | in | `recordBooksInvestorEntry` (`books:manage_investors`) |
| `payout`, `capital_return` | out | `recordBooksInvestorEntry` (`books:manage_investors`) |
| `reinvest` | no money moves | `recordBooksInvestorEntry` (`books:manage_investors`) |
| `profit_share` | no money moves | `shareBooksProfit` (`books:manage_investors`) |
| `payroll` | out (an expense in profit, category "Payroll") | none: Payroll's adapter calls `BooksEntryService.recordPayroll` when a run is paid (#288) |

## The domain entry point

`@kwtech/module-basic-bookkeeping` is pure: `moneyOnHand`, `investorBalances`,
`loanBalances`, `borrowerTotals` and `borrowerKey`, `profitShares`, `allocate` (largest remainder, to the centavo),
`profitBetween`, `profitByMonth`, `planProfitShare`, `checkInvestorEntry`,
`checkLoanRepayment`, `prepareBooksEntry`, `prepareBooksDay`, the statements
(`investorStatement`, `loanStatement`, `cashBook`), the registry, presets and
`BOOKS_OPERATIONS`. The server and the forms run the same functions.

## The rules that keep the numbers honest

- **Balances are added up, never stored**, so they cannot disagree with the
  entries. A read past `BOOKS_LEDGER_MAX` live entries says `truncated`
  (PLAN §12.86).
- **Every write takes the books' lock**: an upsert of `books_settings` bumping
  its version, inside the transaction, before anything is decided. A profit
  share or import commits only if the version is unchanged.
- **A second press records once**: each form sends a `clientId`
  (`@@unique([workspaceId, clientId])`).
- **Dates are days of the workspace's calendar** (`DATE`), never in the future.
- **Once profit is shared through a day**, sales, refunds, expenses, capital,
  capital returns and reinvestments dated on or before it are closed: neither
  recorded nor voided. Payouts, loans, transfers and purchases may still be.
- **A payout is at most what is owed**, unless marked an advance. A capital
  return is at most the capital. A repayment is at most what is owed on the
  loan. A void may not leave capital or a loan below zero.
- **Voiding an investor's entry needs `books:manage_investors`** as well as the
  binding's `books:record`, asked through the access port.
- **A pay run is one `payroll` entry**, written by Payroll when the run is
  marked paid (#288): `recordPayroll` (`clientId` = the run's id, so a retry
  records once), `voidPayroll` (by the run, when the run is voided or
  corrected) and `firstOpenDay` (the day after profit was last shared). It is
  an expense, so it is closed by a profit share like one; the ledger offers no
  Void on it and `voidBooksEntry` refuses it (`part_of_payroll`) — the run
  would still read "In the books".
- **A profit share and a POS import are voided whole, latest first.** Voiding
  any entry of an import voids the import, and its days can be brought in again.
- **POS sales come in whole days, once, in order**, from the chosen first day
  (`posImportFrom`) or the day after the last import, at most 366 days at a
  time, and are refused if the POS could not count them (`truncated`). While
  connected, profit cannot be shared past the last day brought in.
- **Amounts are integer centavos**, `BigInt` columns, read back as numbers; an
  entry is at most ₱1,000,000,000.

## What it declares

| | |
|---|---|
| Feature keys (workspace level) | `books:read`, `books:record`, `books:manage_investors` (privileged) |
| Limits | none |
| Role presets | `books-bookkeeper` (read, record), `books-owner` (all three) |
| Sub-app | `books`, "Books", icon `wallet`, order 50 |
| Tables | `books_investor`, `books_loan`, `books_entry`, `books_sales_import`, `books_profit_share`, `books_settings` |
| Events | `books.changed` |

The web server grants `books-owner` to `workspace-admin`, nothing to
`workspace-user`, and sells the keys in every paid plan
(Basic, Pro and Custom).
