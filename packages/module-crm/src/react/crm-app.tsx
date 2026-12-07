'use client';

import type { AppProps } from '@kwtech/module-kit';
import { cn, LIST_ITEM, LIST_KEYS, searchIntoList } from '@kwtech/web-ui/react';
import { Archive, Building2, Contact, Plus, Search, UserPlus } from 'lucide-react';
import { type RefObject, useEffect, useRef } from 'react';
import { Avatar, buttonClass, Chip, EmptyState, inputClass, SkeletonRows } from './components/controls.js';
import { NewCompanyForm, NewContactForm } from './components/forms.js';
import { CompanyPage, ContactPage, ErrorBanner } from './components/records.js';
import type { CrmClient } from './crm-client.js';
import { type CrmState, useCrm } from './use-crm.js';
import { CRM_TABS, type CrmTab } from './view/crm-view.js';
import { listCountry, shownNickname } from './view/profile-view.js';

export interface CrmAppProps extends AppProps {
  /** Injectable, for tests and previews. */
  client?: CrmClient;
  /**
   * On a phone the frame draws the tabs as section chips and says which is
   * open; the app then draws no tab strip of its own.
   */
  section?: CrmTab | null;
}

/**
 * The CRM as a SUB-APP (#250, #251): the organization's contacts, companies
 * and who works where, with their phones, e-mails and addresses.
 *
 * - Three tabs — Company contacts, Contacts, Companies — over one search.
 * - Laid out by the BOX's width (`@container`): wide, the list and the open
 *   record side by side; narrow, one at a time with a way back.
 * - It never navigates: adding, opening and linking happen in place.
 * - Reading and adding are everybody's (`crm:use`); editing and archiving
 *   show only to `crm:manage`, and the API checks again.
 */
export function CrmApp({ organizationId, workspaceId, client, section = null }: CrmAppProps) {
  const state = useCrm(organizationId, workspaceId, client ? { client } : {});
  const { setTab } = state;
  useEffect(() => {
    if (section) setTab(section);
  }, [section, setTab]);

  const paneOpen = state.pane.kind !== 'none';
  return (
    <div className="@container flex h-full min-h-0 w-full flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-1 @3xl:grid-cols-[minmax(18rem,24rem)_1fr]">
        <div
          className={cn(
            'flex min-h-0 min-w-0 flex-col border-border @3xl:flex @3xl:border-r',
            paneOpen ? 'hidden' : 'flex',
          )}
        >
          <ListColumn state={state} showTabs={section === null} />
        </div>
        <div
          className={cn('min-h-0 min-w-0 overflow-y-auto overflow-x-hidden', paneOpen ? 'block' : 'hidden @3xl:block')}
        >
          {/* The pane fills its column, as every other sub-app fills its tab or grid cell.
              A centred reading column here made CRM look thin beside them (#301). */}
          <div className="flex w-full flex-col gap-3 p-3 @lg:p-5">
            <ErrorBanner state={state} />
            <Pane state={state} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ListColumn({ state, showTabs }: { state: CrmState; showTabs: boolean }) {
  const list = useRef<HTMLUListElement>(null);
  const addLabel = state.tab === 'companies' ? 'Add company' : 'Add contact';
  const add = () =>
    state.open(
      state.tab === 'companies'
        ? { kind: 'new_company', seed: state.search }
        : { kind: 'new_contact', companyId: null, companyName: null, seed: state.search },
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2 border-b border-border p-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary/75 text-primary-foreground"
          >
            <Contact className="size-4" />
          </span>
          <h1 className="min-w-0 flex-1 text-xl font-semibold tracking-tight">CRM</h1>
          {state.canUse ? (
            <button type="button" className={buttonClass('primary')} onClick={add}>
              <Plus aria-hidden className="size-4" />
              {addLabel}
            </button>
          ) : null}
        </div>
        {showTabs ? (
          <div role="tablist" aria-label="CRM lists" className="flex gap-1 rounded-lg bg-muted p-1">
            {CRM_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={state.tab === tab.key}
                className={cn(
                  'min-w-0 flex-1 rounded-md px-1.5 py-1.5 text-xs leading-tight font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  state.tab === tab.key ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
                onClick={() => state.setTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : null}
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <input
            type="search"
            aria-label="Search name, company, phone or e-mail"
            placeholder="Search name, company, phone or e-mail"
            className={cn(inputClass, 'pl-8')}
            value={state.search}
            onChange={(event) => state.setSearch(event.target.value)}
            onKeyDown={searchIntoList(list)}
          />
        </div>
        <label className="flex w-fit items-center gap-1.5 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={state.archived}
            onChange={(event) => state.setArchived(event.target.checked)}
          />
          <Archive aria-hidden className="size-3.5" />
          Show the archive instead
        </label>
        {!state.live ? (
          <p role="status" className="text-xs text-muted-foreground">
            Not live: other people’s changes show when you reload.
          </p>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ListRows state={state} list={list} onAdd={add} addLabel={addLabel} />
        {state.hasMore ? (
          <div className="p-2">
            <button type="button" className={buttonClass('ghost', 'w-full')} onClick={() => void state.loadMore()}>
              Show more
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function rowClass(selected: boolean): string {
  return cn(
    'flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors',
    'hover:bg-accent focus-visible:bg-accent focus-visible:outline-none',
    selected && 'bg-accent',
  );
}

function ListRows({
  state,
  list,
  onAdd,
  addLabel,
}: {
  state: CrmState;
  list: RefObject<HTMLUListElement | null>;
  onAdd: () => void;
  addLabel: string;
}) {
  const searching = state.search.trim() !== '';
  const empty = (noun: string) => (
    <EmptyState
      title={
        searching
          ? `No ${noun} match “${state.search.trim()}”.`
          : state.archived
            ? 'The archive is empty.'
            : `No ${noun} yet.`
      }
      text={
        searching
          ? 'Check the spelling, or search by phone or e-mail instead.'
          : state.archived
            ? 'Archived records show here, where someone who manages the CRM can restore them.'
            : 'Everyone in the organization shares this list, from every workspace.'
      }
      action={
        state.canUse && !state.archived ? (
          <button type="button" className={buttonClass('secondary')} onClick={onAdd}>
            <UserPlus aria-hidden className="size-4" />
            {searching ? `${addLabel}: “${state.search.trim()}”` : addLabel}
          </button>
        ) : undefined
      }
    />
  );

  switch (state.tab) {
    case 'contacts': {
      const rows = state.lists.contacts;
      if (rows === null) return <SkeletonRows />;
      if (rows.length === 0) return empty('contacts');
      return (
        <ul ref={list} {...LIST_KEYS} aria-label="Contacts" className="flex flex-col gap-0.5 p-2">
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                {...LIST_ITEM}
                className={rowClass(state.pane.kind === 'contact' && state.pane.id === row.id)}
                onClick={() => state.open({ kind: 'contact', id: row.id })}
              >
                <Avatar name={row.name} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">
                    {row.name}
                    {shownNickname(row.name, row.nickname) ? (
                      <span className="font-normal text-muted-foreground">
                        {' '}
                        “{shownNickname(row.name, row.nickname)}”
                      </span>
                    ) : null}
                  </span>
                  <span className="flex min-w-0 flex-wrap items-center gap-1">
                    {listCountry(row.countryCode) ? <Chip tone="muted">{listCountry(row.countryCode)}</Chip> : null}
                    {row.companies.length === 0 ? <Chip tone="primary">Personal</Chip> : null}
                    {row.companies.slice(0, 2).map((name) => (
                      <Chip key={name}>{name}</Chip>
                    ))}
                    {row.companies.length > 2 ? <Chip tone="muted">+{row.companies.length - 2}</Chip> : null}
                  </span>
                </span>
                <span className="hidden max-w-[40%] shrink-0 truncate text-xs text-muted-foreground @xs:inline">
                  {row.phone ?? row.email ?? ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      );
    }
    case 'companies': {
      const rows = state.lists.companies;
      if (rows === null) return <SkeletonRows />;
      if (rows.length === 0) return empty('companies');
      return (
        <ul ref={list} {...LIST_KEYS} aria-label="Companies" className="flex flex-col gap-0.5 p-2">
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                {...LIST_ITEM}
                className={rowClass(state.pane.kind === 'company' && state.pane.id === row.id)}
                onClick={() => state.open({ kind: 'company', id: row.id })}
              >
                <Avatar name={row.name} company />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{row.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {listCountry(row.countryCode) ? `${listCountry(row.countryCode)} · ` : ''}
                    {row.contactCount === 1 ? '1 person' : `${row.contactCount} people`}
                    {(row.phone ?? row.email) ? ` · ${row.phone ?? row.email}` : ''}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      );
    }
    case 'links': {
      const rows = state.lists.links;
      if (rows === null) return <SkeletonRows />;
      if (rows.length === 0) {
        return (
          <EmptyState
            title={
              searching ? `No one at a company matches “${state.search.trim()}”.` : 'Nobody is linked to a company yet.'
            }
            text="Open a contact and choose “Link to a company”, or add a person from a company’s page."
          />
        );
      }
      return (
        <ul ref={list} {...LIST_KEYS} aria-label="Company contacts" className="flex flex-col gap-0.5 p-2">
          {rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                {...LIST_ITEM}
                className={rowClass(state.pane.kind === 'contact' && state.pane.id === row.contactId)}
                onClick={() => state.open({ kind: 'contact', id: row.contactId })}
              >
                <Avatar name={row.contactName} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">{row.contactName}</span>
                  <span className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground">
                    <Building2 aria-hidden className="size-3.5" />
                    <span className="truncate">{row.companyName}</span>
                    {row.title ? <Chip tone="muted">{row.title}</Chip> : null}
                  </span>
                </span>
                <span className="hidden max-w-[40%] shrink-0 truncate text-xs text-muted-foreground @xs:inline">
                  {row.phone ?? row.email ?? ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      );
    }
  }
}

function Pane({ state }: { state: CrmState }) {
  const { pane } = state;
  switch (pane.kind) {
    case 'none':
      return (
        <div className="hidden flex-col items-center gap-2 py-16 text-center @3xl:flex">
          <Contact aria-hidden className="size-10 text-muted-foreground/60" />
          <p className="text-sm font-medium">Pick someone from the list</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Contacts and companies are shared by the whole organization. Point of sale, bookings, loans and deliveries
            pick people from here.
          </p>
        </div>
      );
    case 'new_contact':
      return (
        <NewContactForm
          key={`${pane.companyId ?? 'personal'}-${pane.seed}`}
          state={state}
          companyId={pane.companyId}
          companyName={pane.companyName}
          companyCountry={pane.companyCountry ?? null}
          seed={pane.seed}
          onCancel={() => state.open({ kind: 'none' })}
          onCreated={(id) => state.open({ kind: 'contact', id })}
          onOpenExisting={(entry) => state.open({ kind: 'contact', id: entry.contactId })}
        />
      );
    case 'new_company':
      return (
        <NewCompanyForm
          key={pane.seed}
          state={state}
          seed={pane.seed}
          onCancel={() => state.open({ kind: 'none' })}
          onCreated={(id) => state.open({ kind: 'company', id })}
          onOpenExisting={(id) => state.open({ kind: 'company', id })}
        />
      );
    case 'contact':
      if (state.contact) return <ContactPage state={state} contact={state.contact} />;
      return state.loadingRecord ? <SkeletonRows count={4} /> : <NotFound state={state} />;
    case 'company':
      if (state.company) return <CompanyPage state={state} company={state.company} />;
      return state.loadingRecord ? <SkeletonRows count={4} /> : <NotFound state={state} />;
  }
}

function NotFound({ state }: { state: CrmState }) {
  return (
    <EmptyState
      title="That record is not here."
      text="It may belong to another organization, or the link is out of date."
      action={
        <button type="button" className={buttonClass('secondary')} onClick={() => state.open({ kind: 'none' })}>
          Back to the list
        </button>
      }
    />
  );
}
