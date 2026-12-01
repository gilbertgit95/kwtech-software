'use client';

import { cn, LIST_ITEM, LIST_KEYS, searchIntoList, useDebouncedValue } from '@kwtech/web-ui/react';
import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CrmClient, CrmScopeView } from '../crm-client.js';
import { listCountry } from '../view/profile-view.js';
import { Avatar, inputClass } from './controls.js';

interface FinderRow {
  id: string;
  name: string;
  hint: string | null;
  /** #268: so a person added at a company starts with the company's country. */
  countryCode: string | null;
}

const FINDER_LIMIT = 8;

/**
 * Finds a company (or a contact) to link to, by name, phone or e-mail. ↑ ↓
 * and Enter from the search box, as every list where one row is picked.
 */
export function RecordFinder({
  client,
  scope,
  kind,
  label,
  exclude = [],
  onPick,
}: {
  client: CrmClient;
  scope: CrmScopeView;
  kind: 'company' | 'contact';
  label: string;
  /** Already linked: not offered again. */
  exclude?: readonly string[];
  onPick: (row: { id: string; name: string; countryCode: string | null }) => void;
}) {
  const [term, setTerm] = useState('');
  const settled = useDebouncedValue(term, 250);
  const [rows, setRows] = useState<FinderRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  // ⚠ By value: a fresh `[]` each render would re-run the search forever.
  const excluded = exclude.join('\n');

  useEffect(() => {
    let cancelled = false;
    const skip = new Set(excluded ? excluded.split('\n') : []);
    const filter = { search: settled.trim() || null, limit: FINDER_LIMIT + skip.size };
    const read =
      kind === 'company'
        ? client.companies(scope, filter).then((page) =>
            page.items.map((item) => ({
              id: item.id,
              name: item.name,
              hint: item.phone ?? item.email ?? (item.contactCount ? `${item.contactCount} people` : null),
              countryCode: item.countryCode,
            })),
          )
        : client.contacts(scope, filter).then((page) =>
            page.items.map((item) => ({
              id: item.id,
              name: item.name,
              hint: item.phone ?? item.email ?? (item.companies.join(', ') || null),
              countryCode: item.countryCode,
            })),
          );
    read
      .then((next) => {
        if (cancelled) return;
        setRows(next.filter((row) => !skip.has(row.id)).slice(0, FINDER_LIMIT));
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : 'Could not search.');
      });
    return () => {
      cancelled = true;
    };
  }, [client, scope, kind, settled, excluded]);

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
        <input
          // biome-ignore lint/a11y/noAutofocus: opened on purpose to find one record.
          autoFocus
          type="search"
          aria-label={label}
          placeholder={label}
          className={cn(inputClass, 'pl-8')}
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          onKeyDown={searchIntoList(list)}
        />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <ul ref={list} {...LIST_KEYS} className="flex max-h-64 flex-col overflow-y-auto">
        {rows?.length === 0 ? (
          <li className="px-2 py-2 text-sm text-muted-foreground">
            {kind === 'company' ? 'No company matches. Add it on the Companies tab first.' : 'No contact matches.'}
          </li>
        ) : null}
        {(rows ?? []).map((row) => (
          <li key={row.id}>
            <button
              type="button"
              {...LIST_ITEM}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
              onClick={() => onPick(row)}
            >
              <Avatar name={row.name} company={kind === 'company'} size="sm" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm">
                  {row.name}
                  {listCountry(row.countryCode) ? (
                    <span className="text-muted-foreground"> · {listCountry(row.countryCode)}</span>
                  ) : null}
                </span>
                {row.hint ? <span className="truncate text-xs text-muted-foreground">{row.hint}</span> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
