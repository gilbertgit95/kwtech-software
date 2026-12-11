import { defineManualChapter } from '@kwtech/module-kit';
import { ITEMS_SECTION } from './01-items.js';
import { SELL_SECTION } from './02-sell.js';
import { ORDERS_SECTION } from './03-orders.js';
import { CUSTOMERS_SECTION } from './04-customers.js';
import { REPORTS_SECTION } from './05-reports.js';
import { SETTINGS_SECTION } from './06-settings.js';

/**
 * The point of sale's chapter of the user manual (#302, #311), exported as
 * `@kwtech/module-basic-pos/manual`: pure data, so the prose reaches only the
 * manual's pages, never the server bundle or the till.
 *
 * Items come FIRST, though the tab is third: a store sells nothing until it
 * has items, and the demo shop's pictures run in book order, so the item made
 * in Items is what the till shows after. The other sections follow the tabs.
 *
 * Every `POS_FEATURE` key is named by a tutorial; none is undocumented. Words
 * people see are quoted exactly as the screens print them; change both
 * together.
 */
export const POS_MANUAL = defineManualChapter({
  id: 'pos',
  title: 'Point of sale',
  part: 'sub-apps',
  summary: 'Selling at the counter: items, orders, payment, receipts, refunds and the sales reports.',
  sections: [ITEMS_SECTION, SELL_SECTION, ORDERS_SECTION, CUSTOMERS_SECTION, REPORTS_SECTION, SETTINGS_SECTION],
});
