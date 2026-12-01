import { borrowerKey } from '@kwtech/module-basic-bookkeeping';
import type { Seeder } from '../types.js';
import {
  type CrmContactPlan,
  freeTextContactDetail,
  moveIntoCrm,
  planCrmContact,
  workspaceNames,
} from './crm-moving.js';

/**
 * The books' investors and borrowers become the organization's CRM contacts
 * (#253), and each investor and loan is linked to one.
 *
 * ## Why a SYNC step
 *
 * As `crm:pos-customers`: it must run unattended on the update that ships
 * #253, and again after the `books:history` importer. Idempotent BY THE ROW:
 * an investor or loan moved holds its `crmContactId`, so the next run finds
 * nothing to do.
 *
 * ## The rules (#250, "Migration") — `crm-moving.ts`
 *
 * Matched by phone or e-mail, then by the same name when exactly one contact
 * has it (#264); nothing lost; logged; not counted against the cap. And here:
 *
 * - **A free-text `contact`** becomes a phone or an e-mail when it clearly is
 *   one, and otherwise goes into the contact's note as typed.
 * - **Loans to the same borrower name in one workspace become ONE contact.**
 *   Not a new match by name: the books already counted them as one borrower
 *   (`borrowerTotals` grouped them by name), and splitting them now would turn
 *   one person's loans into several people's. Across workspaces, and between a
 *   borrower and an investor, nothing is matched by name.
 * - **One investor per contact in a workspace** (the unique index): an
 *   investor whose phone or e-mail is already another investor's there gets a
 *   contact of its own rather than breaking it; `crm:manage` merges later.
 * - The names, companies and numbers on the rows stay as their values at the
 *   time; a loan's own note stays on the loan.
 */
export const crmBooksPeopleSeeder: Seeder = {
  name: 'crm:books-people',
  phase: 'sync',
  description:
    'Move bookkeeping investors and borrowers into the CRM (matched by phone or e-mail only) and link them (#253). Once per row.',
  async run({ prisma, log }) {
    const [investors, loans] = await Promise.all([
      prisma.booksInvestor.findMany({ where: { crmContactId: null }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }),
      prisma.booksLoan.findMany({ where: { crmContactId: null }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }),
    ]);
    if (investors.length === 0 && loans.length === 0) {
      log('nothing to move');
      return;
    }
    const books = await workspaceNames(
      prisma,
      [...investors, ...loans].map((row) => row.workspaceId),
    );
    const from = (workspaceId: string) => `${books.get(workspaceId) ?? 'a workspace'}'s books`;
    let created = 0;
    let joined = 0;

    // ⚠ ONE AT A TIME, IN ORDER: a second row must find the contact the first one just became.
    for (const investor of investors) {
      const plan = planBooksPersonContact(investor.name, [investor.contact], investor.note, from(investor.workspaceId));
      const outcome = await prisma.$transaction(async (tx) => {
        const moved = await moveIntoCrm(tx, investor.organizationId, plan, investor.createdById, {
          // Never onto a contact another investor of this workspace already is: one investor per contact.
          mayJoin: async (contactId) =>
            (await tx.booksInvestor.count({
              where: { workspaceId: investor.workspaceId, crmContactId: contactId, crmCompanyKey: '' },
            })) === 0,
        });
        await tx.booksInvestor.update({
          where: { id: investor.id },
          data: { crmContactId: moved.contactId, crmCompanyId: null, crmDetailId: null, crmCompanyKey: '' },
        });
        return moved;
      });
      if (outcome.joined) joined += 1;
      else created += 1;
    }

    // Loans by (workspace, borrower name): the books' own borrowers. Newest first, so the newest spelling leads.
    const borrowers = new Map<string, typeof loans>();
    for (const loan of loans) {
      const key = `${loan.workspaceId}\u0000${borrowerKey(loan.borrowerName)}`;
      borrowers.set(key, [...(borrowers.get(key) ?? []), loan]);
    }
    let linkedLoans = 0;
    for (const group of borrowers.values()) {
      const newest = group[0];
      if (!newest) continue;
      const plan = planBooksPersonContact(
        newest.borrowerName,
        group.map((loan) => loan.contact),
        null,
        from(newest.workspaceId),
      );
      const outcome = await prisma.$transaction(async (tx) => {
        const moved = await moveIntoCrm(tx, newest.organizationId, plan, newest.createdById);
        const linked = await tx.booksLoan.updateMany({
          where: { id: { in: group.map((loan) => loan.id) }, crmContactId: null },
          data: { crmContactId: moved.contactId },
        });
        return { ...moved, linked: linked.count };
      });
      if (outcome.joined) joined += 1;
      else created += 1;
      linkedLoans += outcome.linked;
    }
    log(
      `${investors.length} investors and ${borrowers.size} borrowers (${linkedLoans} loans) moved: ${created} new contacts, ${joined} joined a contact with the same phone, e-mail or name`,
    );
  },
};

/**
 * The contact an investor or a borrower becomes: their free-text contact
 * lines as details when they clearly are a phone or an e-mail (each distinct
 * one once), the rest kept in the note as typed.
 */
export function planBooksPersonContact(
  name: string,
  contacts: readonly (string | null)[],
  note: string | null,
  from: string,
): CrmContactPlan {
  const distinct = [...new Set(contacts.map((text) => text?.trim() ?? '').filter((text) => text !== ''))];
  return planCrmContact(name, distinct.map(freeTextContactDetail), note, from);
}
