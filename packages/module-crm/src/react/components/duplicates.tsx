'use client';

import { useDebouncedValue } from '@kwtech/web-ui/react';
import { Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { crmCountryName } from '../../domain/countries.js';
import { crmEntryHint } from '../../domain/entries.js';
import type {
  CrmClient,
  CrmCompanyDuplicateView,
  CrmContactDuplicateView,
  CrmPickEntryView,
  CrmScopeView,
} from '../crm-client.js';
import { duplicateReasonText } from '../view/crm-view.js';
import { Avatar, buttonClass, Chip } from './controls.js';

const HINT_DEBOUNCE_MS = 350;

/**
 * Possible duplicates for what a form has typed so far, read as the person
 * types (#250). A hint: it never blocks the save, and a failed read shows
 * nothing rather than an error over a form that works.
 */
export function useDuplicateHints(
  client: CrmClient,
  scope: CrmScopeView,
  kind: 'contact' | 'company',
  name: string,
  details: ReadonlyArray<{ kind: string; value: string }>,
  /** A company's country, org number and TIN (#268): they tell same-named companies apart, and find renamed ones. */
  company: { countryCode: string | null; registrationNumber: string; taxId: string } | null = null,
): { contacts: CrmContactDuplicateView[]; companies: CrmCompanyDuplicateView[] } {
  const probe = useDebouncedValue(JSON.stringify({ name: name.trim(), details, company }), HINT_DEBOUNCE_MS);
  const [found, setFound] = useState<{ contacts: CrmContactDuplicateView[]; companies: CrmCompanyDuplicateView[] }>({
    contacts: [],
    companies: [],
  });
  useEffect(() => {
    let cancelled = false;
    const input = JSON.parse(probe) as {
      name: string;
      details: Array<{ kind: string; value: string }>;
      company: { countryCode: string | null; registrationNumber: string; taxId: string } | null;
    };
    const numbers = (input.company?.registrationNumber.trim() ?? '') + (input.company?.taxId.trim() ?? '');
    if (input.name.length < 3 && input.details.length === 0 && numbers === '') {
      setFound({ contacts: [], companies: [] });
      return;
    }
    client
      .possibleDuplicates(scope, { kind, name: input.name, details: input.details, ...(input.company ?? {}) })
      .then((next) => {
        if (!cancelled) setFound(next);
      })
      .catch(() => {
        // A hint that cannot be read is no hint; the form still saves.
        if (!cancelled) setFound({ contacts: [], companies: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [client, scope, kind, probe]);
  return found;
}

/**
 * Possible duplicate CONTACTS, each with every way they can be picked —
 * personal and per company, each with its own phone and e-mail — so the
 * person can tell at a glance whether it is the same one (#250).
 */
export function ContactDuplicates({
  duplicates,
  actionLabel,
  onUse,
  onMerge,
}: {
  duplicates: readonly CrmContactDuplicateView[];
  /** "Use this one" while adding, "Open" while viewing. */
  actionLabel: string;
  onUse: (entry: CrmPickEntryView) => void;
  /** Viewing, for `crm:manage`: merge that duplicate into the contact on screen (#256). */
  onMerge?: ((duplicate: CrmContactDuplicateView) => void) | undefined;
}) {
  if (duplicates.length === 0) return null;
  return (
    <section aria-label="Possible duplicates" className="rounded-xl border border-dashed border-border bg-muted/30 p-3">
      <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
        <Copy aria-hidden className="size-4 text-muted-foreground" />
        Possible duplicates
      </h3>
      <p className="mb-2 text-xs text-muted-foreground">
        Same person? Use the existing one. Two people can share a name, so adding is never blocked.
      </p>
      <ul className="flex flex-col gap-2">
        {duplicates.map((duplicate) => (
          <li key={duplicate.contactId} className="rounded-lg bg-card p-2">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <Avatar name={duplicate.name} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{duplicate.name}</span>
              {duplicate.archived ? <Chip tone="muted">Archived</Chip> : null}
              <span className="text-xs text-muted-foreground">{duplicateReasonText(duplicate.reasons)}</span>
              {onMerge ? (
                <button
                  type="button"
                  className={buttonClass('secondary', 'h-8 min-h-0 px-2.5 text-xs')}
                  aria-label={`Merge ${duplicate.name} into this contact`}
                  onClick={() => onMerge(duplicate)}
                >
                  Merge into this one
                </button>
              ) : null}
            </div>
            <ul className="flex flex-col">
              {duplicate.entries.map((entry) => (
                <li
                  key={entry.companyContactId ?? `personal-${entry.contactId}`}
                  className="flex flex-wrap items-center gap-2 border-t border-border/60 py-1.5 pl-9 @md:flex-nowrap"
                >
                  <Chip tone={entry.companyId ? 'neutral' : 'primary'}>{entry.companyName ?? 'Personal'}</Chip>
                  <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                    {[entry.phone, entry.email].filter(Boolean).join(' · ') || '—'}
                  </span>
                  <button
                    type="button"
                    className={buttonClass('secondary', 'h-8 min-h-0 px-2.5 text-xs')}
                    aria-label={`${actionLabel}: ${entry.label}${crmEntryHint(entry) ? `, ${crmEntryHint(entry)}` : ''}`}
                    onClick={() => onUse(entry)}
                  >
                    {actionLabel}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Possible duplicate COMPANIES. */
export function CompanyDuplicates({
  duplicates,
  actionLabel,
  onUse,
}: {
  duplicates: readonly CrmCompanyDuplicateView[];
  actionLabel: string;
  onUse: (companyId: string) => void;
}) {
  if (duplicates.length === 0) return null;
  return (
    <section aria-label="Possible duplicates" className="rounded-xl border border-dashed border-border bg-muted/30 p-3">
      <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
        <Copy aria-hidden className="size-4 text-muted-foreground" />
        Possible duplicates
      </h3>
      <ul className="flex flex-col">
        {duplicates.map((duplicate) => (
          <li
            key={duplicate.companyId}
            className="flex flex-wrap items-center gap-2 border-t border-border/60 py-1.5 first:border-t-0"
          >
            <Avatar name={duplicate.name} company size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">
                {duplicate.name}
                {duplicate.countryCode ? (
                  <span className="font-normal text-muted-foreground"> · {crmCountryName(duplicate.countryCode)}</span>
                ) : null}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {duplicateReasonText(duplicate.reasons)}
                {(duplicate.phone ?? duplicate.email) ? ` · ${duplicate.phone ?? duplicate.email}` : ''}
              </span>
            </span>
            {duplicate.archived ? <Chip tone="muted">Archived</Chip> : null}
            <button
              type="button"
              className={buttonClass('secondary', 'h-8 min-h-0 px-2.5 text-xs')}
              aria-label={`${actionLabel}: ${duplicate.name}`}
              onClick={() => onUse(duplicate.companyId)}
            >
              {actionLabel}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
