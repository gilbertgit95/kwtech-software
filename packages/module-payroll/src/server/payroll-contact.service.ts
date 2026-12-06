import {
  type ContactDraft,
  type ContactDuplicate,
  type ContactEntry,
  type ContactGroup,
  type ContactLink,
  type ContactLookup,
  type ContactPicking,
  createContactPicking,
} from '@kwtech/module-kit';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { payrollError } from './payroll.errors.js';
import type { InScope, PayrollWriteClient } from './payroll.repository.js';
import { PAYROLL_CONTACT_DIRECTORY, PAYROLL_PRISMA_WRITE } from './payroll.tokens.js';
import type { PayrollContactDirectory } from './ports.js';

/** How many employees the picker reads for its "recently used". */
const RECENT_ROWS = 40;

/**
 * Payroll's people, who are the CRM's contacts (#283): the picker (search,
 * duplicates, quick add), the link an employee stores, today's names, and
 * this app's part of a CRM merge.
 *
 * ⚠ GUARDED BY PAYROLL'S OWN KEYS (`payroll:prepare`), never a CRM key.
 *
 * ⚠ THE CRM IS NEVER NEEDED TO READ PAYROLL. `lookup` never throws: names
 * show as saved, marked.
 */
@Injectable()
export class PayrollContactService {
  private readonly logger = new Logger('PayrollContacts');
  private readonly picking: ContactPicking;

  constructor(
    @Inject(PAYROLL_PRISMA_WRITE) private readonly prisma: PayrollWriteClient,
    @Optional() @Inject(PAYROLL_CONTACT_DIRECTORY) directory?: PayrollContactDirectory,
  ) {
    this.picking = createContactPicking(directory, {
      refuse: (reason) => payrollError(reason),
      warn: (message) => this.logger.warn(message),
    });
  }

  /** Live contacts matching the term; blank, the latest employees. */
  async search(scope: InScope, term: string): Promise<readonly ContactGroup[]> {
    return this.picking.search(scope.organizationId, term, async () => {
      const rows = await this.prisma.payrollEmployee.findMany({
        where: scope,
        orderBy: [{ id: 'desc' }],
        take: RECENT_ROWS,
      });
      return rows.map((row) => row.crmContactId);
    });
  }

  async duplicates(scope: InScope, draft: ContactDraft): Promise<readonly ContactDuplicate[]> {
    return this.picking.duplicates(scope.organizationId, draft);
  }

  async add(scope: InScope, actorId: string, draft: ContactDraft): Promise<ContactEntry> {
    return this.picking.add(scope, actorId, draft);
  }

  /** The contact as it can still be picked today (archived: refused). Asked before any transaction. */
  async link(scope: InScope, contactId: string): Promise<ContactLink> {
    return this.picking.link(scope.organizationId, { contactId, companyId: null, detailId: null });
  }

  /** Today's names for these contacts, in ONE call. Never throws. */
  async lookup(scope: InScope, contactIds: readonly string[]): Promise<ContactLookup> {
    return this.picking.lookup(
      scope.organizationId,
      contactIds.map((contactId) => ({ contactId, companyId: null, detailId: null })),
    );
  }

  /**
   * A CRM merge (#256): every employee naming `from` names `to` instead,
   * across the organization. Payslips keep the contact they were made for —
   * the record of who was paid.
   *
   * ⚠ ONE EMPLOYEE PER PERSON PER WORKSPACE: where `to` is already an
   * employee of that workspace, the row stays on `from` (the CRM still reads
   * it as `to`) and the preparer sees both, rather than a merge creating a
   * second pay record. Safe to run again.
   */
  async relink(organizationId: string, from: string, to: string): Promise<number> {
    const theirs = await this.prisma.payrollEmployee.findMany({
      where: { organizationId, crmContactId: from },
      orderBy: [{ id: 'asc' }],
      take: 500,
    });
    let moved = 0;
    // One at a time: each checks its own workspace first.
    for (const employee of theirs) {
      const taken = await this.prisma.payrollEmployee.findFirst({
        where: { workspaceId: employee.workspaceId, crmContactId: to },
      });
      if (taken) continue;
      const result = await this.prisma.payrollEmployee.updateMany({
        where: { organizationId, workspaceId: employee.workspaceId, id: employee.id },
        data: { crmContactId: to },
      });
      moved += result.count;
    }
    return moved;
  }
}
