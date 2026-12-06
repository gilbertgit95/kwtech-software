import { BooksContactService } from '@kwtech/module-basic-bookkeeping/server';
import { StockSupplierService } from '@kwtech/module-basic-inventory/server';
import { PosContactService } from '@kwtech/module-basic-pos/server';
import { BookingContactService } from '@kwtech/module-booking/server';
import type { CrmRelinker } from '@kwtech/module-crm/server';
import { PayrollContactService } from '@kwtech/module-payroll/server';
import type { ModuleRef } from '@nestjs/core';

/**
 * THE APPS' PARTS OF A CRM MERGE (#256): each app that links contacts moves
 * its links from the merged contact to the kept one, through its own
 * service's `relink` — the POS's orders, the books' loans and investors,
 * booking's bookings, stock's deliveries, payroll's employees.
 *
 * ## ⚠ FOUND LATE, through `ModuleRef`
 *
 * Every one of those apps imports the CRM's module (their pickers read its
 * directory). For the CRM to inject their services it would have to import
 * their modules: a cycle Nest refuses at boot. So each relinker finds its
 * service the first time a merge needs it — as `change-listener.ts` finds
 * their publishers. An app that is not mounted here is simply not in the list
 * of work: it holds no links to move.
 *
 * The order is the merge's order: a merge stops at the first app that fails
 * and is finished by asking again, so a fixed order makes "waiting for stock"
 * mean the same thing on every retry.
 */
export function crmRelinkers(moduleRef: ModuleRef): readonly CrmRelinker[] {
  const apps: Array<
    [string, new (...args: never[]) => { relink(org: string, from: string, to: string): Promise<number> }]
  > = [
    ['pos', PosContactService],
    ['books', BooksContactService],
    ['booking', BookingContactService],
    ['stock', StockSupplierService],
    // Payroll's employees (#286). Payslips keep the contact they were made for.
    ['payroll', PayrollContactService],
  ];
  return apps.map(([app, type]) => ({
    app,
    async relink(organizationId: string, from: string, to: string): Promise<number> {
      let service: { relink(org: string, from: string, to: string): Promise<number> } | null = null;
      try {
        service = moduleRef.get(type, { strict: false });
      } catch {
        // That app is not mounted in this app: it has no links to move.
      }
      return service ? service.relink(organizationId, from, to) : 0;
    },
  }));
}
