import { contactLabel, contactShown } from '@kwtech/module-kit';
import type { StockMoveView } from '../../views.js';

/**
 * A delivery's supplier as the history shows it (#255): the CRM's name today
 * for a picked one — "Mark (Company A)", with "was … at the time" when the
 * name on the delivery differs — or the text typed for one who is not in the
 * CRM. Null when the delivery named nobody.
 */
export function supplierText(
  move: Pick<
    StockMoveView,
    'supplier' | 'supplierCompanyName' | 'crmContactId' | 'supplierNow' | 'supplierNowUnavailable'
  >,
): string | null {
  if (!move.supplier && !move.crmContactId) return null;
  const shown = contactShown({
    linked: Boolean(move.crmContactId) || move.supplierNow !== null || move.supplierNowUnavailable,
    atTime: { name: move.supplier, company: move.supplierCompanyName, contact: null },
    now: move.supplierNow ? { ...move.supplierNow, contact: null } : null,
  });
  const name = contactLabel(shown.name, shown.company);
  const aside = [shown.atTheTime, shown.note].filter(Boolean).join(', ');
  return aside ? `${name} (${aside})` : name;
}
