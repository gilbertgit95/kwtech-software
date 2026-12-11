import { defineManualChapter } from '@kwtech/module-kit';
import { STOCK_SECTION } from './01-stock.js';
import { PRODUCTS_SECTION } from './02-products.js';
import { STOCK_TAKES_SECTION } from './03-stock-takes.js';
import { CATEGORIES_SECTION } from './04-categories.js';

/**
 * The stock app's chapter of the user manual (#302, #311), exported as
 * `@kwtech/module-basic-inventory/manual`: pure data, so the prose reaches
 * only the manual's pages, never the server bundle or the app.
 *
 * One section per tab, in the tabs' order. Every `STOCK_FEATURE` key is named
 * by a tutorial; none is undocumented. Words people see are quoted exactly as
 * the screens print them; change both together.
 */
export const STOCK_MANUAL = defineManualChapter({
  id: 'stock',
  title: 'Stock',
  part: 'sub-apps',
  summary: 'Goods and materials on hand, what each product uses up, deliveries, waste and stock takes.',
  sections: [STOCK_SECTION, PRODUCTS_SECTION, STOCK_TAKES_SECTION, CATEGORIES_SECTION],
});
