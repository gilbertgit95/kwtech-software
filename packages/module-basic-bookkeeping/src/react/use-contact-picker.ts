'use client';

import type { ContactPickerAdding, ContactPickerProps } from '@kwtech/web-ui/react';
import { useMemo } from 'react';
import type { BooksClient, BooksScopeView } from './books-client.js';

/**
 * The web-ui `ContactPicker`'s callbacks, wired to the books' own operations
 * (#253): `booksContacts`, `booksContactDuplicates`, `addBooksContact` —
 * guarded by `books:record`, answered by the CRM through the app's port.
 * Stable across renders: a new `search` would re-run the picker's search.
 */
export function useBooksContactPicker(
  client: BooksClient,
  scope: BooksScopeView,
): { search: ContactPickerProps['search']; adding: ContactPickerAdding } {
  return useMemo(
    () => ({
      search: (text: string) => client.contacts(scope, text),
      adding: {
        duplicates: (draft) => client.contactDuplicates(scope, draft),
        create: (draft) => client.addContact(scope, draft),
      },
    }),
    [client, scope],
  );
}
