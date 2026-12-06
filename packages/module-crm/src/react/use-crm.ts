'use client';

import { useHoldsFeature, useRealtime, useRealtimeLive } from '@kwtech/module-kit/react';
import { useDebouncedValue } from '@kwtech/web-ui/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CRM_FEATURE } from '../feature-keys.js';
import { CRM_OPERATIONS } from '../operations.js';
import {
  type CrmClient,
  type CrmCompanyContactRowView,
  type CrmCompanySummaryView,
  type CrmCompanyView,
  type CrmContactSummaryView,
  type CrmContactView,
  type CrmEventView,
  type CrmScopeView,
  createCrmClient,
} from './crm-client.js';
import type { CrmTab } from './view/crm-view.js';

/** Re-read once after a burst of events, not once per event. */
const REREAD_DEBOUNCE_MS = 200;
const SEARCH_DEBOUNCE_MS = 250;
/** How long a (re)connecting socket may take before the screen says it is not live. */
const NOT_LIVE_AFTER_MS = 8000;

/** What the right-hand pane shows. */
export type CrmPane =
  | { kind: 'none' }
  | { kind: 'contact'; id: string }
  | { kind: 'company'; id: string }
  | {
      kind: 'new_contact';
      companyId: string | null;
      companyName: string | null;
      /** The company's country (#268), so the person starts there. */
      companyCountry?: string | null;
      seed: string;
    }
  | { kind: 'new_company'; seed: string };

export interface CrmLists {
  links: CrmCompanyContactRowView[] | null;
  contacts: CrmContactSummaryView[] | null;
  companies: CrmCompanySummaryView[] | null;
}

export interface CrmState {
  scope: CrmScopeView;
  client: CrmClient;
  canUse: boolean;
  canManage: boolean;
  /** #284: `crm:link_members`, organization level — link a contact to an account. Cosmetic: the API checks again. */
  canLinkMembers: boolean;
  live: boolean;
  tab: CrmTab;
  setTab(tab: CrmTab): void;
  search: string;
  setSearch(search: string): void;
  archived: boolean;
  setArchived(archived: boolean): void;
  lists: CrmLists;
  hasMore: boolean;
  loadMore(): Promise<void>;
  pane: CrmPane;
  open(pane: CrmPane): void;
  contact: CrmContactView | null;
  company: CrmCompanyView | null;
  /** True while the open record is loading for the first time. */
  loadingRecord: boolean;
  error: string | null;
  dismissError(): void;
  busy: boolean;
  /** Runs one act, shows its refusal, and re-reads. Resolves true when it succeeded. */
  run(action: (client: CrmClient) => Promise<void>): Promise<boolean>;
  reload(): void;
}

/**
 * The CRM screen's one data hook: the list of the open tab, the open record,
 * and every act, re-read after each one and after every live event.
 */
export function useCrm(organizationId: string, workspaceId: string, options: { client?: CrmClient } = {}): CrmState {
  const scope = useMemo(() => ({ organizationId, workspaceId }), [organizationId, workspaceId]);
  const client = useMemo(() => options.client ?? createCrmClient(), [options.client]);
  const realtime = useRealtime();
  const live = useRealtimeLive(NOT_LIVE_AFTER_MS);
  const canUse = useHoldsFeature(CRM_FEATURE.use);
  const canManage = useHoldsFeature(CRM_FEATURE.manage);
  const canLinkMembers = useHoldsFeature(CRM_FEATURE.linkMembers);

  const [tab, setTab] = useState<CrmTab>('contacts');
  const [search, setSearch] = useState('');
  const settled = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const [archived, setArchived] = useState(false);
  const [lists, setLists] = useState<CrmLists>({ links: null, contacts: null, companies: null });
  const [cursor, setCursor] = useState<string | null>(null);
  const [pane, setPane] = useState<CrmPane>({ kind: 'none' });
  const [contact, setContact] = useState<CrmContactView | null>(null);
  const [company, setCompany] = useState<CrmCompanyView | null>(null);
  const [loadingRecord, setLoadingRecord] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(0);
  const inFlight = useRef(false);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filter = useMemo(() => ({ search: settled.trim() || null, archived }), [settled, archived]);

  // The open tab's list: from the start whenever the tab, the search or the archive switch changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `generation` is the re-read trigger.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      switch (tab) {
        case 'links': {
          const page = await client.companyContacts(scope, filter);
          if (!cancelled) setLists((current) => ({ ...current, links: page.items }));
          return page.nextCursor;
        }
        case 'contacts': {
          const page = await client.contacts(scope, filter);
          if (!cancelled) setLists((current) => ({ ...current, contacts: page.items }));
          return page.nextCursor;
        }
        case 'companies': {
          const page = await client.companies(scope, filter);
          if (!cancelled) setLists((current) => ({ ...current, companies: page.items }));
          return page.nextCursor;
        }
      }
    };
    load()
      .then((next) => {
        if (!cancelled) setCursor(next ?? null);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : 'Could not load the CRM.');
      });
    return () => {
      cancelled = true;
    };
  }, [client, scope, tab, filter, generation]);

  // The open record, read again on every change to it (and every live event).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `generation` is the re-read trigger.
  useEffect(() => {
    let cancelled = false;
    if (pane.kind !== 'contact' && pane.kind !== 'company') {
      setContact(null);
      setCompany(null);
      return;
    }
    setLoadingRecord(true);
    const load =
      pane.kind === 'contact'
        ? client.contact(scope, pane.id).then((view) => {
            if (cancelled) return;
            setContact(view);
            setCompany(null);
          })
        : client.company(scope, pane.id).then((view) => {
            if (cancelled) return;
            setCompany(view);
            setContact(null);
          });
    load
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : 'Could not open that record.');
      })
      .finally(() => {
        if (!cancelled) setLoadingRecord(false);
      });
    return () => {
      cancelled = true;
    };
  }, [client, scope, pane, generation]);

  const reload = useCallback(() => setGeneration((value) => value + 1), []);

  const scheduleReload = useCallback(() => {
    if (pending.current) return;
    pending.current = setTimeout(() => {
      pending.current = null;
      reload();
    }, REREAD_DEBOUNCE_MS);
  }, [reload]);

  // Live: any change in this organization's CRM re-reads what is on screen.
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe<{ crmEvents: CrmEventView }>(
      CRM_OPERATIONS.crmEvents,
      () => scheduleReload(),
      { organizationId: scope.organizationId, workspaceId: scope.workspaceId },
    );
    return () => {
      unsubscribe();
      if (pending.current) clearTimeout(pending.current);
      pending.current = null;
    };
  }, [realtime, scope, scheduleReload]);

  const loadMore = useCallback(async () => {
    if (!cursor) return;
    try {
      const next = { ...filter, cursor };
      switch (tab) {
        case 'links': {
          const page = await client.companyContacts(scope, next);
          setLists((current) => ({ ...current, links: [...(current.links ?? []), ...page.items] }));
          setCursor(page.nextCursor);
          return;
        }
        case 'contacts': {
          const page = await client.contacts(scope, next);
          setLists((current) => ({ ...current, contacts: [...(current.contacts ?? []), ...page.items] }));
          setCursor(page.nextCursor);
          return;
        }
        case 'companies': {
          const page = await client.companies(scope, next);
          setLists((current) => ({ ...current, companies: [...(current.companies ?? []), ...page.items] }));
          setCursor(page.nextCursor);
          return;
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load more.');
    }
  }, [client, scope, tab, filter, cursor]);

  const run = useCallback(
    async (action: (api: CrmClient) => Promise<void>): Promise<boolean> => {
      if (inFlight.current) return false;
      inFlight.current = true;
      setBusy(true);
      setError(null);
      try {
        await action(client);
        return true;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'That could not be saved.');
        return false;
      } finally {
        inFlight.current = false;
        setBusy(false);
        reload();
      }
    },
    [client, reload],
  );

  const changeTab = useCallback((next: CrmTab) => {
    setTab(next);
    setCursor(null);
  }, []);

  return {
    scope,
    client,
    canUse,
    canManage,
    canLinkMembers,
    live,
    tab,
    setTab: changeTab,
    search,
    setSearch,
    archived,
    setArchived,
    lists,
    hasMore: cursor !== null,
    loadMore,
    pane,
    open: setPane,
    contact: pane.kind === 'contact' && contact?.id === pane.id ? contact : null,
    company: pane.kind === 'company' && company?.id === pane.id ? company : null,
    loadingRecord,
    error,
    dismissError: () => setError(null),
    busy,
    run,
    reload,
  };
}
