import { type ManualSection, md } from '@kwtech/module-kit';
import { STOCK_FEATURE } from '../feature-keys.js';

/** Categories: grouping stock items. Words quoted as `categories-section.tsx` prints them. */
export const CATEGORIES_SECTION: ManualSection = {
  id: 'categories',
  title: 'Categories',
  summary: 'Grouping stock items, to filter the list and to count one shelf at a time.',
  tutorials: [
    {
      id: 'group-stock-items',
      title: 'Group stock items',
      features: [STOCK_FEATURE.manage],
      body: md`
        1. Open **Stock** and choose **Categories**, then **New category**.
        2. Type the **Name** ("Paper", "Lamination", "Mugs and blanks") and choose **Save**.
        3. Give each stock item its **Category** from the item's own form.

        Rename or archive a category from its row. Categories match how your shelves are laid out, so a stock take
        can count one shelf at a time.
      `,
    },
  ],
};
