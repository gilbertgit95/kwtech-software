'use client';

import { cn } from '@kwtech/web-ui/react';
import {
  Archive,
  AtSign,
  Globe,
  Link2,
  type LucideIcon,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { useId, useState } from 'react';
import {
  CRM_DETAIL_KIND_LABELS,
  CRM_DETAIL_KINDS,
  CRM_DETAIL_REFUSAL_MESSAGES,
  crmDetailHref,
  prepareCrmDetail,
} from '../../domain/details.js';
import type { CrmDetailKind } from '../../types.js';
import type { CrmDetailInput, CrmDetailView } from '../crm-client.js';
import {
  type CrmDetailLine,
  detailCaption,
  detailInputMode,
  detailPlaceholder,
  newDetailLine,
  sortDetails,
} from '../view/crm-view.js';
import { buttonClass, inputClass } from './controls.js';

const KIND_ICONS: Readonly<Record<CrmDetailKind, LucideIcon>> = {
  mobile: Smartphone,
  telephone: Phone,
  email: Mail,
  address: MapPin,
  facebook: Globe,
  messenger: MessageCircle,
  instagram: AtSign,
  whatsapp: MessageCircle,
  viber: MessageCircle,
  telegram: AtSign,
  website: Link2,
};

export function KindIcon({ kind, className }: { kind: CrmDetailKind; className?: string }) {
  const Icon = KIND_ICONS[kind];
  return <Icon aria-hidden className={cn('size-4 shrink-0 text-muted-foreground', className)} />;
}

function KindSelect({
  value,
  onChange,
  id,
  label,
}: {
  value: CrmDetailKind;
  onChange: (kind: CrmDetailKind) => void;
  id?: string;
  label: string;
}) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as CrmDetailKind)}
      className={cn(inputClass, 'w-auto shrink-0 pr-7')}
    >
      {CRM_DETAIL_KINDS.map((kind) => (
        <option key={kind} value={kind}>
          {CRM_DETAIL_KIND_LABELS[kind]}
        </option>
      ))}
    </select>
  );
}

/**
 * The details of a record being ADDED: one line per phone, e-mail, address
 * or account, every one optional. Empty lines are not sent.
 */
export function DetailLinesEditor({
  lines,
  errors,
  onChange,
}: {
  lines: readonly CrmDetailLine[];
  errors: Readonly<Record<string, string>>;
  onChange: (lines: CrmDetailLine[]) => void;
}) {
  const [counter, setCounter] = useState(0);
  const patch = (key: string, next: Partial<CrmDetailLine>) =>
    onChange(lines.map((line) => (line.key === key ? { ...line, ...next } : line)));
  const add = (kind: CrmDetailKind) => {
    setCounter(counter + 1);
    onChange([...lines, newDetailLine(kind, `added-${counter}`)]);
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">Phones, e-mails and addresses</legend>
      {lines.map((line) => (
        <div key={line.key} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2 @md:flex-nowrap">
            <KindSelect label="Kind of detail" value={line.kind} onChange={(kind) => patch(line.key, { kind })} />
            <input
              aria-label={CRM_DETAIL_KIND_LABELS[line.kind]}
              aria-invalid={Boolean(errors[line.key])}
              className={cn(inputClass, 'min-w-0 flex-1 basis-40')}
              inputMode={detailInputMode(line.kind)}
              type={line.kind === 'email' ? 'email' : 'text'}
              autoComplete="off"
              placeholder={detailPlaceholder(line.kind)}
              value={line.value}
              onChange={(event) => patch(line.key, { value: event.target.value })}
            />
            <input
              aria-label="Label (optional)"
              className={cn(inputClass, 'w-28 shrink-0')}
              placeholder="Label"
              value={line.label}
              onChange={(event) => patch(line.key, { label: event.target.value })}
            />
            <button
              type="button"
              className={buttonClass('ghost', 'px-2')}
              aria-label={line.primary ? 'Main one of its kind' : 'Make this the main one of its kind'}
              aria-pressed={line.primary}
              onClick={() =>
                onChange(
                  lines.map((other) =>
                    other.kind === line.kind
                      ? { ...other, primary: other.key === line.key ? !line.primary : false }
                      : other,
                  ),
                )
              }
            >
              <Star aria-hidden className={cn('size-4', line.primary && 'fill-current text-primary')} />
            </button>
            <button
              type="button"
              className={buttonClass('ghost', 'px-2')}
              aria-label="Remove this line"
              onClick={() => onChange(lines.filter((other) => other.key !== line.key))}
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
          {errors[line.key] ? (
            <p role="alert" className="text-xs text-destructive">
              {errors[line.key]}
            </p>
          ) : null}
        </div>
      ))}
      <div className="flex flex-wrap gap-1.5">
        {(['mobile', 'email', 'telephone', 'address', 'website'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            className={buttonClass('secondary', 'h-8 min-h-0 px-2.5 text-xs')}
            onClick={() => add(kind)}
          >
            <Plus aria-hidden className="size-3.5" />
            {CRM_DETAIL_KIND_LABELS[kind]}
          </button>
        ))}
        <select
          aria-label="Add a messaging account"
          className={cn(inputClass, 'h-8 w-auto py-0 text-xs')}
          value=""
          onChange={(event) => {
            if (event.target.value) add(event.target.value as CrmDetailKind);
          }}
        >
          <option value="">+ Messaging…</option>
          {(['facebook', 'messenger', 'instagram', 'whatsapp', 'viber', 'telegram'] as const).map((kind) => (
            <option key={kind} value={kind}>
              {CRM_DETAIL_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}

/**
 * The details of a SAVED record: each one tappable (call, mail, open), the
 * main one of its kind starred. `crm:manage` may edit and archive; everybody
 * may add.
 */
export function DetailList({
  details,
  canManage,
  canAdd,
  busy,
  emptyText,
  onAdd,
  onUpdate,
  onArchive,
}: {
  details: readonly CrmDetailView[];
  canManage: boolean;
  canAdd: boolean;
  busy: boolean;
  emptyText: string;
  onAdd: (detail: CrmDetailInput) => Promise<boolean>;
  onUpdate: (detail: CrmDetailView, input: { value: string; label: string; primary: boolean }) => Promise<boolean>;
  onArchive: (detail: CrmDetailView, archived: boolean) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const live = sortDetails(details.filter((detail) => detail.archivedAt === null));
  const archived = details.filter((detail) => detail.archivedAt !== null);

  return (
    <div className="flex flex-col gap-1">
      {live.length === 0 && !adding ? <p className="text-sm text-muted-foreground">{emptyText}</p> : null}
      <ul className="flex flex-col">
        {live.map((detail) =>
          editing === detail.id ? (
            <li key={detail.id}>
              <DetailEditRow
                detail={detail}
                busy={busy}
                onCancel={() => setEditing(null)}
                onSave={async (input) => {
                  if (await onUpdate(detail, input)) setEditing(null);
                }}
              />
            </li>
          ) : (
            <li key={detail.id} className="group flex items-center gap-2 rounded-md px-1 py-1.5 hover:bg-accent/50">
              <KindIcon kind={detail.kind} />
              <span className="flex min-w-0 flex-1 flex-col">
                <DetailValue detail={detail} />
                <span className="text-xs text-muted-foreground">{detailCaption(detail)}</span>
              </span>
              {detail.primary ? (
                <Star aria-label="Main one of its kind" className="size-3.5 shrink-0 fill-current text-primary" />
              ) : null}
              {canManage ? (
                <span className="flex shrink-0 gap-0.5">
                  <button
                    type="button"
                    className={buttonClass('ghost', 'size-8 min-h-0 px-0')}
                    aria-label={`Edit ${detailCaption(detail)} ${detail.value}`}
                    onClick={() => setEditing(detail.id)}
                  >
                    <Pencil aria-hidden className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    className={buttonClass('ghost', 'size-8 min-h-0 px-0')}
                    aria-label={`Archive ${detailCaption(detail)} ${detail.value}`}
                    disabled={busy}
                    onClick={() => void onArchive(detail, true)}
                  >
                    <Archive aria-hidden className="size-3.5" />
                  </button>
                </span>
              ) : null}
            </li>
          ),
        )}
      </ul>
      {adding ? (
        <AddDetailRow
          busy={busy}
          onCancel={() => setAdding(false)}
          onAdd={async (input) => {
            if (await onAdd(input)) setAdding(false);
          }}
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {canAdd && !adding ? (
          <button
            type="button"
            className={buttonClass('ghost', 'h-8 min-h-0 px-2 text-xs')}
            onClick={() => setAdding(true)}
          >
            <Plus aria-hidden className="size-3.5" />
            Add a phone, e-mail or address
          </button>
        ) : null}
        {canManage && archived.length > 0 ? (
          <button
            type="button"
            className={buttonClass('ghost', 'h-8 min-h-0 px-2 text-xs')}
            aria-expanded={showArchived}
            onClick={() => setShowArchived(!showArchived)}
          >
            {showArchived ? 'Hide' : 'Show'} archived ({archived.length})
          </button>
        ) : null}
      </div>
      {showArchived && canManage ? (
        <ul className="flex flex-col border-t border-border pt-1">
          {archived.map((detail) => (
            <li key={detail.id} className="flex items-center gap-2 px-1 py-1 text-muted-foreground">
              <KindIcon kind={detail.kind} />
              <span className="min-w-0 flex-1 truncate text-sm line-through">{detail.value}</span>
              <button
                type="button"
                className={buttonClass('ghost', 'h-8 min-h-0 px-2 text-xs')}
                disabled={busy}
                onClick={() => void onArchive(detail, false)}
              >
                <RotateCcw aria-hidden className="size-3.5" />
                Restore
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** The value as a link where tapping it means something (call, mail, profile). */
function DetailValue({ detail }: { detail: CrmDetailView }) {
  const href = crmDetailHref(detail.kind, detail.value);
  if (!href) return <span className="break-words text-sm">{detail.value}</span>;
  const external = href.startsWith('https:');
  return (
    <a
      href={href}
      className="break-words text-sm text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {detail.value}
    </a>
  );
}

function AddDetailRow({
  busy,
  onAdd,
  onCancel,
}: {
  busy: boolean;
  onAdd: (input: CrmDetailInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<CrmDetailKind>('mobile');
  const [value, setValue] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  async function submit(): Promise<void> {
    const prepared = prepareCrmDetail(kind, value, label);
    if ('refused' in prepared) {
      setError(CRM_DETAIL_REFUSAL_MESSAGES[prepared.refused]);
      return;
    }
    setError(null);
    await onAdd({ kind, value: prepared.value, label: prepared.label });
  }

  return (
    <form
      className="flex flex-col gap-1 rounded-lg border border-border p-2"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex flex-wrap items-center gap-2 @md:flex-nowrap">
        <KindSelect id={`${id}-kind`} label="Kind of detail" value={kind} onChange={setKind} />
        <input
          // biome-ignore lint/a11y/noAutofocus: the person just asked to add one; the field is what they type next.
          autoFocus
          aria-label={CRM_DETAIL_KIND_LABELS[kind]}
          aria-invalid={Boolean(error)}
          className={cn(inputClass, 'min-w-0 flex-1 basis-40')}
          inputMode={detailInputMode(kind)}
          placeholder={detailPlaceholder(kind)}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <input
          aria-label="Label (optional)"
          className={cn(inputClass, 'w-28 shrink-0')}
          placeholder="Label"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass('ghost')} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={buttonClass('primary')} disabled={busy || value.trim() === ''}>
          {busy ? 'Adding…' : 'Add'}
        </button>
      </div>
    </form>
  );
}

function DetailEditRow({
  detail,
  busy,
  onSave,
  onCancel,
}: {
  detail: CrmDetailView;
  busy: boolean;
  onSave: (input: { value: string; label: string; primary: boolean }) => Promise<void>;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(detail.value);
  const [label, setLabel] = useState(detail.label);
  const [primary, setPrimary] = useState(detail.primary);
  const [error, setError] = useState<string | null>(null);

  async function submit(): Promise<void> {
    const prepared = prepareCrmDetail(detail.kind, value, label);
    if ('refused' in prepared) {
      setError(CRM_DETAIL_REFUSAL_MESSAGES[prepared.refused]);
      return;
    }
    setError(null);
    await onSave({ value: prepared.value, label: prepared.label, primary });
  }

  return (
    <form
      className="flex flex-col gap-1 rounded-lg border border-border p-2"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex flex-wrap items-center gap-2 @md:flex-nowrap">
        <KindIcon kind={detail.kind} />
        <input
          // biome-ignore lint/a11y/noAutofocus: the person pressed Edit on this very line.
          autoFocus
          aria-label={CRM_DETAIL_KIND_LABELS[detail.kind]}
          aria-invalid={Boolean(error)}
          className={cn(inputClass, 'min-w-0 flex-1 basis-40')}
          inputMode={detailInputMode(detail.kind)}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <input
          aria-label="Label (optional)"
          className={cn(inputClass, 'w-28 shrink-0')}
          placeholder="Label"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
        <label className="flex shrink-0 items-center gap-1 text-xs">
          <input type="checkbox" checked={primary} onChange={(event) => setPrimary(event.target.checked)} />
          Main one
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">The change shows everywhere this detail is used, at once.</p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass('ghost')} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={buttonClass('primary')} disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}
