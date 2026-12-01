'use client';

import {
  ContactPicker,
  type ContactPickerDetail,
  type ContactPickerValue,
  cn,
  LIST_KEYS,
  ListDrawer,
  listNeighbours,
} from '@kwtech/web-ui/react';
import { type LucideIcon, Mail, MessageCircle, Phone, UsersRound } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { PosContactGroupView } from '../pos-client.js';
import { usePosContactPicker } from '../use-contact-picker.js';
import { usePosData } from '../use-pos-data.js';
import type { TillState } from '../use-till.js';
import {
  customerInitials,
  customerSummary,
  emailHref,
  orderStatusChip,
  orderTitle,
  phoneHref,
  whenText,
} from '../view/manage.js';
import { formatPeso } from '../view/money.js';
import { Alert, Empty, RowButton, StatusChip } from './layout.js';

/**
 * Customers (D5, D23, #252): the store's regulars — the organization's CRM
 * contacts who ordered here — and each one's orders in this store.
 *
 * ⚠ THE CRM OWNS WHO THEY ARE. Names, numbers and companies are added at the
 * till's picker and edited in the CRM app, so the same person is the same
 * record in every store and every app. This section only reads them, and
 * lists what they did HERE.
 *
 * Their orders are the ones LINKED to them — personal and at every company —
 * never a walk-in who typed the same name.
 */
export function CustomersSection({ state, onOpenOrder }: { state: TillState; onOpenOrder: (orderId: string) => void }) {
  const { client, scope } = state;
  const picker = usePosContactPicker(client, scope, state.canSell);
  const [selected, setSelected] = useState<string | null>(null);
  const [found, setFound] = useState<PosContactGroupView | null>(null);
  const loadRecent = useCallback(() => client.contacts(scope, ''), [client, scope]);
  const recent = usePosData(scope, loadRecent, ['order', 'customers'], 'Could not load the recent customers.');
  const rows = recent.data ?? [];
  const around = listNeighbours(
    rows.map((row) => row.contactId),
    selected,
  );
  const group = rows.find((row) => row.contactId === selected) ?? (found?.contactId === selected ? found : null);

  /** A contact picked with the search: shown even when they have not ordered here lately. */
  const open = (value: ContactPickerValue | null) => {
    if (!value) return;
    const { entry } = value;
    setFound(
      rows.find((row) => row.contactId === entry.contactId) ?? {
        contactId: entry.contactId,
        name: entry.contactName,
        entries: [{ ...entry, details: [...entry.details] }],
      },
    );
    setSelected(entry.contactId);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <Alert message={recent.error} />
      <ListDrawer
        onClose={() => setSelected(null)}
        label="customer"
        step={{
          onPrevious: around.previous ? () => setSelected(around.previous) : null,
          onNext: around.next ? () => setSelected(around.next) : null,
          position: around.position,
        }}
        list={
          <>
            <ContactPicker
              label="Customer"
              value={null}
              onChange={open}
              search={picker.search}
              adding={picker.adding}
              placeholder="Find a customer: name, company, phone or e-mail"
            />
            <p className="px-1 text-xs font-medium text-muted-foreground">Ordered here lately</p>
            {rows.length === 0 ? (
              <EmptyList loading={recent.loading} />
            ) : (
              <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto" {...LIST_KEYS}>
                {rows.map((row) => (
                  <li key={row.contactId}>
                    <RowButton selected={row.contactId === selected} onClick={() => setSelected(row.contactId)}>
                      <span className="flex min-w-0 items-center gap-3">
                        <Avatar name={row.name} />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-medium">{row.name}</span>
                          <span className="truncate text-xs text-muted-foreground">{groupLine(row)}</span>
                        </span>
                      </span>
                    </RowButton>
                  </li>
                ))}
              </ul>
            )}
          </>
        }
        detail={
          selected && group ? (
            <CustomerProfile key={selected} state={state} group={group} onOpenOrder={onOpenOrder} />
          ) : selected ? (
            <Empty>That customer is no longer in the CRM’s live list.</Empty>
          ) : null
        }
      />
    </div>
  );
}

/** "Company A, Company B" — or the phone that tells them apart. */
function groupLine(group: PosContactGroupView): string {
  const companies = group.entries.flatMap((entry) => (entry.companyName ? [entry.companyName] : []));
  if (companies.length > 0) return companies.join(', ');
  const personal = group.entries[0];
  return personal?.phone ?? personal?.email ?? 'No contact recorded';
}

/** Nobody has ordered as a linked customer yet: says what linking does, and where. */
function EmptyList({ loading }: { loading: boolean }) {
  if (loading) return <Empty>Loading…</Empty>;
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-8 text-center">
      <UsersRound aria-hidden="true" className="size-8 text-muted-foreground" />
      <p className="text-sm font-medium">No linked customers yet</p>
      <p className="text-sm text-muted-foreground">
        Pick a customer on an order at the till — from the CRM, or add them there — and they appear here with their
        orders. Search above to find anybody in the CRM.
      </p>
    </div>
  );
}

function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary',
        large ? 'size-14 text-lg' : 'size-9 text-xs',
      )}
    >
      {customerInitials(name)}
    </span>
  );
}

/**
 * One contact as this store knows them: who they are and how to reach them
 * (from the CRM, every way they can be picked), what they bought and owe
 * here, and their orders here.
 */
function CustomerProfile({
  state,
  group,
  onOpenOrder,
}: {
  state: TillState;
  group: PosContactGroupView;
  onOpenOrder: (orderId: string) => void;
}) {
  const { client, scope, timeZone } = state;
  const loadOrders = useCallback(
    () => client.orders(scope, 'all', null, group.contactId),
    [client, scope, group.contactId],
  );
  const orders = usePosData(scope, loadOrders, ['order', 'customers'], 'Could not load their orders.');
  const history = orders.data ?? [];
  const summary = customerSummary(history);

  return (
    <section aria-label={group.name} className="flex flex-col gap-4">
      <header className="flex items-start gap-3">
        <Avatar name={group.name} large />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="truncate text-lg font-semibold tracking-tight">{group.name}</h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {summary.owed > 0 ? (
              <StatusChip label={`Owes the store ${formatPeso(summary.owed)}`} tone="warning" />
            ) : (
              <span className="text-xs text-muted-foreground">
                {summary.lastAt ? `Last order ${whenText(summary.lastAt, timeZone)}` : 'No orders here yet'}
              </span>
            )}
          </div>
        </div>
      </header>

      <dl className="grid grid-cols-3 gap-2">
        <Stat label="Orders" value={String(summary.orders)} />
        <Stat label="Spent" value={formatPeso(summary.spent)} />
        <Stat label="Owes" value={formatPeso(summary.owed)} warn={summary.owed > 0} />
      </dl>

      <div className="flex flex-col gap-2">
        {group.entries.map((entry) => (
          <div key={entry.companyId ?? 'personal'} className="flex flex-col rounded-lg border border-border">
            <p className="border-b border-border px-3 py-2 text-sm font-medium">
              {entry.companyName ? `At ${entry.companyName}` : 'Personal'}
              {entry.title ? <span className="font-normal text-muted-foreground"> · {entry.title}</span> : null}
            </p>
            {entry.details.length === 0 ? (
              <p className="px-3 py-2.5 text-sm text-muted-foreground">No way to reach them is recorded here.</p>
            ) : (
              entry.details.map((detail) => <DetailRow key={detail.id} detail={detail} />)
            )}
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Names, numbers and companies are kept in the CRM app, the same for every store. Change them there.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <h3 className="text-sm font-semibold">Their orders here</h3>
        <Alert message={orders.error} />
        {history.length === 0 ? (
          <Empty>{orders.loading ? 'Loading…' : 'No orders linked to them in this store yet.'}</Empty>
        ) : (
          <ul className="flex flex-col gap-1" {...LIST_KEYS}>
            {history.map((row) => (
              <li key={row.id}>
                <RowButton selected={false} onClick={() => onOpenOrder(row.id)}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="font-medium">{orderTitle(row)}</span>
                    <StatusChip {...orderStatusChip(row)} />
                    <span className="truncate text-xs text-muted-foreground">
                      {whenText(row.paidAt ?? row.finalisedAt ?? row.createdAt, timeZone)}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatPeso(row.total)}</span>
                </RowButton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** One number of the profile's summary. */
function Stat({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-border px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={cn('truncate text-base font-semibold tabular-nums', warn ? 'text-status-warning-foreground' : null)}
      >
        {value}
      </dd>
    </div>
  );
}

const DETAIL_ICONS: Readonly<Record<string, LucideIcon>> = {
  mobile: Phone,
  telephone: Phone,
  email: Mail,
};

/**
 * One way of reaching them, with the link that does it where one is safe: a
 * `tel:` or `mailto:` built by `phoneHref` / `emailHref`. Accounts and
 * addresses are shown as text — a stored value is never drawn as an
 * arbitrary link.
 */
function DetailRow({ detail }: { detail: ContactPickerDetail }) {
  const Icon = DETAIL_ICONS[detail.kind] ?? MessageCircle;
  const href =
    detail.kind === 'email'
      ? emailHref(detail.value)
      : detail.kind === 'mobile' || detail.kind === 'telephone'
        ? phoneHref(detail.value)
        : null;
  return (
    <div className="flex items-center gap-3 border-t border-border px-3 py-2.5 first:border-t-0">
      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-col">
        <span className="text-xs capitalize text-muted-foreground">
          {detail.kind}
          {detail.label ? ` · ${detail.label}` : ''}
          {detail.primary ? ' · primary' : ''}
        </span>
        {href ? (
          <a href={href} className="break-words text-sm text-primary underline-offset-2 hover:underline">
            {detail.value}
          </a>
        ) : (
          <span className="break-words text-sm">{detail.value}</span>
        )}
      </div>
    </div>
  );
}
