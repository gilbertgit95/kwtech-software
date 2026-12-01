'use client';

import { cn, LIST_ITEM, LIST_KEYS, searchIntoList } from '@kwtech/web-ui/react';
import { Check, ChevronDown, Globe, Search, X } from 'lucide-react';
import { type KeyboardEvent, useMemo, useRef, useState } from 'react';
import { crmCountryName, searchCrmCountries } from '../../domain/countries.js';
import { CRM_MONTH_NAMES } from '../../domain/profile.js';
import { birthdayDayCount, type CrmBirthdayDraft } from '../view/profile-view.js';
import { inputClass } from './controls.js';

/** How many countries the open list shows at once; typing narrows the rest. */
const COUNTRY_ROWS_MAX = 60;

/**
 * THE COUNTRY, picked from the list (#268) — never typed as free text. Closed,
 * it reads like a field: the country's name and its code. Opened, a search box
 * and the list beneath it: "jap", "JP" and "Japan" all find Japan; ↓ goes into
 * the list, ↑ ↓ move, Enter picks, Escape closes. The list sits in the page,
 * not floating, so on a phone it scrolls with the form and never hides under
 * the keyboard.
 *
 * `id` and the aria props come from `Field`, so the label names the button.
 */
export function CountrySelect({
  value,
  onChange,
  id,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
}: {
  value: string | null;
  onChange: (code: string | null) => void;
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const found = useMemo(() => searchCrmCountries(term).slice(0, COUNTRY_ROWS_MAX), [term]);

  function close(): void {
    setOpen(false);
    setTerm('');
    button.current?.focus();
  }

  /** Escape closes the list and goes back to the field, from the search box or a row. */
  function closeOnEscape(event: KeyboardEvent): boolean {
    if (event.key !== 'Escape') return false;
    event.preventDefault();
    event.stopPropagation();
    close();
    return true;
  }

  function pick(code: string | null): void {
    onChange(code);
    close();
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <button
          ref={button}
          id={id}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={cn(inputClass, 'flex min-h-9 items-center gap-2 text-left')}
          onClick={() => (open ? close() : setOpen(true))}
        >
          <Globe aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          {value ? (
            <span className="min-w-0 flex-1 truncate">
              {crmCountryName(value)} <span className="text-xs text-muted-foreground">{value}</span>
            </span>
          ) : (
            <span className="min-w-0 flex-1 truncate text-muted-foreground">No country</span>
          )}
          <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </button>
        {value && !open ? (
          <button
            type="button"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Clear the country"
            onClick={() => onChange(null)}
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="flex flex-col gap-1 rounded-lg border border-border bg-card p-1.5">
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
            />
            <input
              // biome-ignore lint/a11y/noAutofocus: the list was opened to search it.
              autoFocus
              type="search"
              aria-label="Search countries"
              placeholder="Type a country or its code"
              autoComplete="off"
              className={cn(inputClass, 'pl-8')}
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              onKeyDown={(event) => {
                if (closeOnEscape(event)) return;
                // Enter with one row left picks it: "japan" ⏎ is enough.
                if (event.key === 'Enter') {
                  event.preventDefault();
                  const only = found.length === 1 ? found[0] : undefined;
                  if (only) pick(only.code);
                  return;
                }
                searchIntoList(list)(event);
              }}
            />
          </div>
          <ul ref={list} {...LIST_KEYS} aria-label="Countries" className="flex max-h-60 flex-col overflow-y-auto">
            {found.length === 0 ? (
              <li className="px-2 py-2 text-sm text-muted-foreground">No country matches “{term.trim()}”.</li>
            ) : null}
            {found.map((country) => (
              <li key={country.code}>
                <button
                  type="button"
                  {...LIST_ITEM}
                  aria-current={country.code === value ? 'true' : undefined}
                  className="flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                  onClick={() => pick(country.code)}
                  onKeyDown={(event) => {
                    closeOnEscape(event);
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{country.name}</span>
                  <span className="text-xs text-muted-foreground">{country.code}</span>
                  {country.code === value ? <Check aria-hidden className="size-4 text-primary" /> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/**
 * A BIRTHDAY as three boxes: day, month, and an optional year — so "5 March"
 * is kept without inventing a year. The day box offers only the days the
 * month has (29 February with no year, or in a leap year).
 */
export function BirthdayInput({
  value,
  onChange,
  id,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
}: {
  value: CrmBirthdayDraft;
  onChange: (next: CrmBirthdayDraft) => void;
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string | undefined;
}) {
  const days = birthdayDayCount(value.month, value.year);
  const selectClass = cn(inputClass, 'w-auto min-w-0');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        id={id}
        aria-label="Birthday: day"
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={selectClass}
        value={value.day}
        onChange={(event) => onChange({ ...value, day: event.target.value })}
      >
        <option value="">Day</option>
        {Array.from({ length: days }, (_, index) => String(index + 1)).map((day) => (
          <option key={day} value={day}>
            {day}
          </option>
        ))}
      </select>
      <select
        aria-label="Birthday: month"
        aria-invalid={invalid}
        className={cn(selectClass, 'flex-1')}
        value={value.month}
        onChange={(event) => onChange({ ...value, month: event.target.value })}
      >
        <option value="">Month</option>
        {CRM_MONTH_NAMES.map((name, index) => (
          <option key={name} value={String(index + 1)}>
            {name}
          </option>
        ))}
      </select>
      <input
        aria-label="Birthday: year (optional)"
        aria-invalid={invalid}
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        placeholder="Year"
        className={cn(inputClass, 'w-24')}
        value={value.year}
        onChange={(event) => onChange({ ...value, year: event.target.value.replace(/\D/gu, '') })}
      />
      {value.day || value.month || value.year ? (
        <button
          type="button"
          className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Clear the birthday"
          onClick={() => onChange({ day: '', month: '', year: '' })}
        >
          <X aria-hidden className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
