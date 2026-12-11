'use client';

import { LIST_ITEM, LIST_KEYS, searchIntoList } from '@kwtech/web-ui/react';
import { Search } from 'lucide-react';
import { useId, useMemo, useRef, useState } from 'react';
import { type ManualSearchEntry, searchManual } from '@/components/manual/manual-search-rules';

/**
 * Search over every tutorial's title and text (#307), in the browser: the
 * manual is small and ships with the app, so there is no server to ask and it
 * works offline. The entries come from the contents page, already flattened.
 */
export function ManualSearch({ entries }: { entries: readonly ManualSearchEntry[] }) {
  const [query, setQuery] = useState('');
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const results = useMemo(() => searchManual(entries, query), [entries, query]);

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="sr-only">
        Search the manual
      </label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the manual…"
          className="h-10 w-full rounded-lg border border-input bg-background pr-3 pl-9 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onKeyDown={searchIntoList(list)}
        />
      </div>
      {query.trim() ? (
        results.length === 0 ? (
          <p role="status" className="text-sm text-muted-foreground">
            Nothing in the manual matches “{query.trim()}”. Try a shorter word.
          </p>
        ) : (
          <ul
            ref={list}
            {...LIST_KEYS}
            aria-label="Search results"
            className="divide-y divide-border rounded-lg border border-border"
          >
            {results.map((entry) => (
              <li key={entry.href}>
                <a
                  href={entry.href}
                  {...LIST_ITEM}
                  className="block px-3 py-2 hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                >
                  <span className="block text-sm font-medium">{entry.title}</span>
                  <span className="block text-xs text-muted-foreground">{entry.trail}</span>
                </a>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
