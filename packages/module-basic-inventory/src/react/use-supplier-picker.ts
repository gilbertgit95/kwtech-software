'use client';

import type { ContactPickerAdding, ContactPickerProps } from '@kwtech/web-ui/react';
import { useMemo } from 'react';
import type { StockClient, StockScopeView } from './stock-client.js';

/**
 * The web-ui `ContactPicker`'s callbacks for a delivery's supplier (#255),
 * wired to stock's own operations (`stockSuppliers`,
 * `stockSupplierDuplicates`, `addStockSupplier`) — guarded by `stock:receive`.
 * Stable across renders.
 */
export function useStockSupplierPicker(
  client: StockClient,
  scope: StockScopeView,
): { search: ContactPickerProps['search']; adding: ContactPickerAdding } {
  return useMemo(
    () => ({
      search: (text: string) => client.suppliers(scope, text),
      adding: {
        duplicates: (draft) => client.supplierDuplicates(scope, draft),
        create: (draft) => client.addSupplier(scope, draft),
      },
    }),
    [client, scope],
  );
}
