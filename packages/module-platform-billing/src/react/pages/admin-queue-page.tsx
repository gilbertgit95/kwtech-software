'use client';

import { DEFAULT_TIME_ZONE } from '@kwtech/module-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type BillingAdminClient,
  type BillingQueuePageView,
  createBillingAdminClient,
} from '../billing-admin-client.js';
import { AdminBillingTabs } from '../components/admin-tabs.js';
import { buttonClass, ErrorLine, Section } from '../components/ui.js';
import { billingAdminRequestHref } from '../routes.js';
import { isReadyToCheck, ownOrganizationTag, queueChecks, sortQueue } from '../view/admin-view.js';
import { formatInstantDay, formatMoney, requestKindLabel, requestStateLabel } from '../view/billing-view.js';

export interface AdminQueuePageProps {
  client?: BillingAdminClient;
}

/**
 * `/admin/billing` (phase 7): the platform's billing queue. Waiting requests,
 * the ones whose payment details cover the bill first (ready to check), then
 * the oldest; each with what the organization asked for, its bill and every
 * check that flags. And the decided requests, newest first: where an approval
 * to void, or any past bill or receipt, is found.
 */
export function AdminQueuePage({ client }: AdminQueuePageProps = {}) {
  const api = useMemo(() => client ?? createBillingAdminClient(), [client]);
  const [tab, setTab] = useState<'waiting' | 'decided'>('waiting');
  const [page, setPage] = useState<BillingQueuePageView | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The billing time zone, from the settings: every request's day is shown in it. */
  const [timeZone, setTimeZone] = useState<string>(DEFAULT_TIME_ZONE);
  const [loadingMore, setLoadingMore] = useState(false);
  /**
   * Which list is in view, bumped on every fresh load (a tab switch). A
   * "Show more" answer for an older list is dropped: appended to the new tab
   * it would mix the two lists and hand over the old tab's cursor.
   */
  const generation = useRef(0);

  useEffect(() => {
    let cancelled = false;
    api
      .settings()
      .then((settings) => {
        if (!cancelled) setTimeZone(settings.timeZone);
      })
      .catch(() => {
        // A queue reader without the settings still sees the queue; days then fall back to the default zone.
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  const load = useCallback(
    (which: 'waiting' | 'decided', isCancelled: () => boolean = () => false) => {
      generation.current += 1;
      setPage(null);
      setError(null);
      setLoadingMore(false);
      (which === 'waiting' ? api.queue(null) : api.decided(null))
        .then((next) => {
          if (!isCancelled()) setPage(next);
        })
        .catch((cause: unknown) => {
          if (!isCancelled()) setError(cause instanceof Error ? cause.message : 'Could not load the queue.');
        });
    },
    [api],
  );

  useEffect(() => {
    let cancelled = false;
    load(tab, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load, tab]);

  /**
   * The next page of the list in view, appended without repeats. The answer
   * counts only if the same list is still in view and still ends at the
   * cursor it was asked from; one request at a time, so a double click asks
   * once.
   */
  async function more() {
    const cursor = page?.nextCursor;
    if (!cursor || loadingMore) return;
    const asked = generation.current;
    setLoadingMore(true);
    try {
      const next = await (tab === 'waiting' ? api.queue(cursor) : api.decided(cursor));
      if (asked !== generation.current) return;
      setPage((current) => {
        if (!current || current.nextCursor !== cursor) return current;
        const seen = new Set(current.items.map((item) => item.request.id));
        return {
          items: [...current.items, ...next.items.filter((item) => !seen.has(item.request.id))],
          nextCursor: next.nextCursor,
        };
      });
    } catch (cause) {
      if (asked === generation.current) setError(cause instanceof Error ? cause.message : 'Could not load more.');
    } finally {
      if (asked === generation.current) setLoadingMore(false);
    }
  }

  const items = page ? (tab === 'waiting' ? sortQueue(page.items) : page.items) : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <AdminBillingTabs current="queue" />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Billing queue</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Requests from every organization. A request is approved once its payment is confirmed; the checks below flag
            what to look at, and never decide.
          </p>
        </div>
      </header>

      <div role="tablist" aria-label="Requests" className="flex gap-2">
        {(['waiting', 'decided'] as const).map((which) => (
          <button
            key={which}
            type="button"
            role="tab"
            aria-selected={tab === which}
            className={buttonClass(tab === which ? 'primary' : 'secondary')}
            onClick={() => setTab(which)}
          >
            {which === 'waiting' ? 'Waiting' : 'Decided'}
          </button>
        ))}
      </div>

      {error ? <ErrorLine message={error} onDismiss={() => setError(null)} onReload={() => load(tab)} /> : null}

      <Section title={tab === 'waiting' ? 'Waiting for a decision' : 'Decided, newest first'}>
        {items === null ? (
          error ? null : (
            <div className="h-32 animate-pulse rounded-md bg-muted" />
          )
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {tab === 'waiting' ? 'Nothing is waiting.' : 'Nothing has been decided yet.'}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item) => {
              const { request } = item;
              const currency = request.bill?.currency ?? 'PHP';
              const checks = queueChecks(item.flags, currency);
              const own = ownOrganizationTag(item.flags);
              return (
                <li key={request.id}>
                  <a
                    href={billingAdminRequestHref(request.id)}
                    className="block rounded-md border border-border p-3 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-medium">
                        {item.organizationName ?? request.organizationId}: {requestKindLabel(request.kind)},{' '}
                        {request.bill?.planLabel ?? request.planLabel}
                      </span>
                      <span className="text-muted-foreground">
                        {tab === 'waiting'
                          ? isReadyToCheck(request)
                            ? 'Ready to check'
                            : 'Waiting for payment details'
                          : requestStateLabel(request.state)}{' '}
                        · {formatInstantDay(request.requestedAt, timeZone)}
                      </span>
                    </span>
                    <span className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
                      {request.bill ? (
                        <span>
                          Bill {request.bill.number}: {formatMoney(request.bill.total, currency)}
                        </span>
                      ) : null}
                      {own ? <span className="font-medium text-foreground">{own}</span> : null}
                      {tab === 'waiting' && checks.length > 0 ? (
                        <span>{checks.length === 1 ? '1 check to read' : `${checks.length} checks to read`}</span>
                      ) : null}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        {page?.nextCursor ? (
          <button type="button" className={`${buttonClass()} mt-3`} disabled={loadingMore} onClick={() => void more()}>
            {loadingMore ? 'Loading…' : 'Show more'}
          </button>
        ) : null}
      </Section>
    </div>
  );
}
