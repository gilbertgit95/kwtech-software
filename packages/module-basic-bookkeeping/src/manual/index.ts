import { defineManualChapter } from '@kwtech/module-kit';
import { OVERVIEW_SECTION } from './01-overview.js';
import { MONEY_SECTION } from './02-money.js';
import { INVESTORS_SECTION } from './03-investors.js';
import { LOANS_SECTION } from './04-loans.js';
import { SETTINGS_SECTION } from './05-settings.js';

/**
 * The books' chapter of the user manual (#302, #311), exported as
 * `@kwtech/module-basic-bookkeeping/manual`: pure data, so the prose reaches
 * only the manual's pages, never the server bundle or the app.
 *
 * One section per tab, in the tabs' order. Every `BOOKS_FEATURE` key is named
 * by a tutorial; none is undocumented. Words people see are quoted exactly as
 * the screens print them; change both together.
 */
export const BOOKS_MANUAL = defineManualChapter({
  id: 'books',
  title: 'Books',
  part: 'sub-apps',
  summary: 'The business’s money: cash on hand, money in and out, investors and profit shares, and loans.',
  sections: [OVERVIEW_SECTION, MONEY_SECTION, INVESTORS_SECTION, LOANS_SECTION, SETTINGS_SECTION],
});
