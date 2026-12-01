'use client';

import { ContactPicker, type ContactPickerValue, cn } from '@kwtech/web-ui/react';
import { useId } from 'react';
import type { BooksContext } from '../use-books.js';
import { useBooksContactPicker } from '../use-contact-picker.js';

/**
 * Who an investor or a loan is about (#253): the web-ui `ContactPicker` over
 * the organization's CRM — "Mark (Personal)", "Mark (Company A)", or added on
 * the spot — with the form's label, hint and error around it. The same picker
 * as the till's customers, so it is learnt once.
 */
export function PersonField({
  books,
  label,
  value,
  onChange,
  error,
  hint,
  clearable = false,
}: {
  books: BooksContext;
  label: string;
  value: ContactPickerValue | null;
  onChange: (value: ContactPickerValue | null) => void;
  error?: string | undefined;
  hint?: string | undefined;
  clearable?: boolean;
}) {
  const picker = useBooksContactPicker(books.client, books.scope);
  const noteId = useId();
  const note = error ?? hint;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <ContactPicker
        label={label}
        value={value}
        onChange={onChange}
        search={picker.search}
        adding={picker.adding}
        clearable={clearable}
        placeholder="Search name, company, phone or e-mail"
      />
      {note ? (
        <p
          id={noteId}
          role={error ? 'alert' : undefined}
          className={cn('text-xs', error ? 'text-destructive' : 'text-muted-foreground')}
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}
