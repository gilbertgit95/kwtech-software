'use client';

import type { ContactPickerAdding, ContactPickerProps } from '@kwtech/web-ui/react';
import { useMemo } from 'react';
import type { PosClient, PosScopeView } from './pos-client.js';

/**
 * The web-ui `ContactPicker`'s callbacks, wired to the POS's own operations
 * (#252): `posContacts`, `posContactDuplicates`, `addPosContact` — guarded by
 * the POS's keys, answered by the CRM through the app's port.
 *
 * Stable across renders (a new `search` would re-run the picker's search),
 * and `adding` is null for somebody who may not sell: they may look, not add.
 */
export function usePosContactPicker(
  client: PosClient,
  scope: PosScopeView,
  mayAdd: boolean,
): { search: ContactPickerProps['search']; adding: ContactPickerAdding | null } {
  return useMemo(() => {
    const search: ContactPickerProps['search'] = (text) => client.contacts(scope, text);
    const adding: ContactPickerAdding | null = mayAdd
      ? {
          duplicates: (draft) => client.contactDuplicates(scope, draft),
          create: (draft) => client.addContact(scope, draft),
        }
      : null;
    return { search, adding };
  }, [client, scope, mayAdd]);
}
