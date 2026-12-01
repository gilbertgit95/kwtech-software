'use client';

import { cn } from '@kwtech/web-ui/react';
import { Building2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { prepareCrmName, prepareCrmNote, prepareCrmTitle } from '../../domain/names.js';
import { CRM_REFUSAL_MESSAGES } from '../../domain/refusals.js';
import type { CrmPickEntryView } from '../crm-client.js';
import type { CrmState } from '../use-crm.js';
import {
  CRM_FIRST_LINES,
  type CrmDetailLine,
  detailLineErrors,
  detailLineProbes,
  detailLinesInput,
  newDetailLine,
  seedFromSearch,
} from '../view/crm-view.js';
import { buttonClass, Field, inputClass } from './controls.js';
import { DetailLinesEditor } from './details.js';
import { CompanyDuplicates, ContactDuplicates, useDuplicateHints } from './duplicates.js';
import { RecordFinder } from './finder.js';

/** The first lines of a new record: one per kind people are asked for most, the seed filled in. */
function firstLines(seed: string): { name: string; lines: CrmDetailLine[] } {
  const seeded = seedFromSearch(seed);
  const lines = CRM_FIRST_LINES.map((kind) => {
    const line = newDetailLine(kind, `first-${kind}`);
    return seeded.kind === kind ? { ...line, value: seeded.value } : line;
  });
  return { name: seeded.name, lines };
}

/**
 * Adding a CONTACT. Only the name is required. Possible duplicates show as
 * the name and phone are typed, each with every way that person can be
 * picked, and "Open this one" goes to them instead of adding (#250).
 */
export function NewContactForm({
  state,
  companyId,
  companyName,
  seed,
  onCreated,
  onCancel,
  onOpenExisting,
}: {
  state: CrmState;
  companyId: string | null;
  companyName: string | null;
  seed: string;
  onCreated: (contactId: string) => void;
  onCancel: () => void;
  onOpenExisting: (entry: CrmPickEntryView) => void;
}) {
  const start = useMemo(() => firstLines(seed), [seed]);
  const [name, setName] = useState(start.name);
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [lines, setLines] = useState<CrmDetailLine[]>(start.lines);
  const [company, setCompany] = useState<{ id: string; name: string } | null>(
    companyId ? { id: companyId, name: companyName ?? 'the company' } : null,
  );
  const [choosingCompany, setChoosingCompany] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; note?: string; title?: string }>({});
  const [saving, setSaving] = useState(false);
  const lineErrors = detailLineErrors(lines);
  const probes = useMemo(() => detailLineProbes(lines), [lines]);
  const hints = useDuplicateHints(state.client, state.scope, 'contact', name, probes);

  async function submit(): Promise<void> {
    const next: typeof errors = {};
    if ('refused' in prepareCrmName(name)) next.name = CRM_REFUSAL_MESSAGES.invalid_name;
    if ('refused' in prepareCrmNote(note)) next.note = CRM_REFUSAL_MESSAGES.invalid_note;
    if ('refused' in prepareCrmTitle(title)) next.title = CRM_REFUSAL_MESSAGES.invalid_title;
    setErrors(next);
    if (Object.keys(next).length > 0 || Object.keys(lineErrors).length > 0) return;
    setSaving(true);
    let createdId: string | null = null;
    const ok = await state.run(async (api) => {
      const created = await api.createContact(state.scope, {
        name,
        note,
        details: detailLinesInput(lines),
        ...(company ? { companyId: company.id, title } : {}),
      });
      createdId = created.id;
    });
    setSaving(false);
    if (ok && createdId) onCreated(createdId);
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <FormHeader title="Add a contact" onCancel={onCancel} />
      <Field label="Name" hint="The only thing needed. Two people may share a name." error={errors.name}>
        {(props) => (
          <input
            {...props}
            // biome-ignore lint/a11y/noAutofocus: the form opened to type this.
            autoFocus
            autoComplete="off"
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </Field>

      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Company</span>
        {company ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-2">
            <Building2 aria-hidden className="size-4 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-sm">{company.name}</span>
            <button
              type="button"
              className={buttonClass('ghost', 'size-8 min-h-0 px-0')}
              aria-label="Add them as a person, not under a company"
              onClick={() => setCompany(null)}
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        ) : choosingCompany ? (
          <RecordFinder
            client={state.client}
            scope={state.scope}
            kind="company"
            label="Find the company"
            onPick={(row) => {
              setCompany(row);
              setChoosingCompany(false);
            }}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Personal — not under a company.</span>
            <button
              type="button"
              className={buttonClass('secondary', 'h-8 min-h-0 text-xs')}
              onClick={() => setChoosingCompany(true)}
            >
              At a company…
            </button>
          </div>
        )}
        {company ? (
          <p className="text-xs text-muted-foreground">
            The details below are theirs at {company.name}. Personal ones can be added on their page.
          </p>
        ) : null}
      </div>

      {company ? (
        <Field label="Title at the company (optional)" error={errors.title}>
          {(props) => (
            <input
              {...props}
              className={inputClass}
              placeholder="Owner, purchasing…"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          )}
        </Field>
      ) : null}

      <DetailLinesEditor lines={lines} errors={lineErrors} onChange={setLines} />

      <ContactDuplicates duplicates={hints.contacts} actionLabel="Open this one" onUse={onOpenExisting} />

      <Field label="Note (optional)" error={errors.note}>
        {(props) => (
          <textarea
            {...props}
            rows={2}
            className={cn(inputClass, 'resize-y')}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
      </Field>

      <FormButtons saving={saving} label="Add contact" onCancel={onCancel} />
    </form>
  );
}

/** Adding a COMPANY: a name, and its own phones, e-mails and addresses. */
export function NewCompanyForm({
  state,
  seed,
  onCreated,
  onCancel,
  onOpenExisting,
}: {
  state: CrmState;
  seed: string;
  onCreated: (companyId: string) => void;
  onCancel: () => void;
  onOpenExisting: (companyId: string) => void;
}) {
  const start = useMemo(() => firstLines(seed), [seed]);
  const [name, setName] = useState(start.name);
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<CrmDetailLine[]>(() =>
    start.lines.map((line) => (line.kind === 'mobile' && line.value === '' ? { ...line, kind: 'telephone' } : line)),
  );
  const [errors, setErrors] = useState<{ name?: string; note?: string }>({});
  const [saving, setSaving] = useState(false);
  const lineErrors = detailLineErrors(lines);
  const probes = useMemo(() => detailLineProbes(lines), [lines]);
  const hints = useDuplicateHints(state.client, state.scope, 'company', name, probes);

  async function submit(): Promise<void> {
    const next: typeof errors = {};
    if ('refused' in prepareCrmName(name)) next.name = CRM_REFUSAL_MESSAGES.invalid_name;
    if ('refused' in prepareCrmNote(note)) next.note = CRM_REFUSAL_MESSAGES.invalid_note;
    setErrors(next);
    if (Object.keys(next).length > 0 || Object.keys(lineErrors).length > 0) return;
    setSaving(true);
    let createdId: string | null = null;
    const ok = await state.run(async (api) => {
      createdId = (await api.createCompany(state.scope, { name, note, details: detailLinesInput(lines) })).id;
    });
    setSaving(false);
    if (ok && createdId) onCreated(createdId);
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <FormHeader title="Add a company" onCancel={onCancel} />
      <Field label="Company name" hint="The only thing needed." error={errors.name}>
        {(props) => (
          <input
            {...props}
            // biome-ignore lint/a11y/noAutofocus: the form opened to type this.
            autoFocus
            autoComplete="organization"
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </Field>
      <DetailLinesEditor lines={lines} errors={lineErrors} onChange={setLines} />
      <CompanyDuplicates duplicates={hints.companies} actionLabel="Open this one" onUse={onOpenExisting} />
      <Field label="Note (optional)" error={errors.note}>
        {(props) => (
          <textarea
            {...props}
            rows={2}
            className={cn(inputClass, 'resize-y')}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
      </Field>
      <FormButtons saving={saving} label="Add company" onCancel={onCancel} />
    </form>
  );
}

function FormHeader({ title, onCancel }: { title: string; onCancel: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="min-w-0 flex-1 text-lg font-semibold tracking-tight">{title}</h2>
      <button
        type="button"
        className={buttonClass('ghost', 'size-9 px-0')}
        aria-label="Close without adding"
        onClick={onCancel}
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/** Kept in view at the bottom of a long form, so Add is always one tap away on a phone. */
function FormButtons({ saving, label, onCancel }: { saving: boolean; label: string; onCancel: () => void }) {
  return (
    <div className="sticky bottom-0 -mx-1 flex justify-end gap-2 bg-background/95 px-1 py-2 backdrop-blur">
      <button type="button" className={buttonClass('ghost')} onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className={buttonClass('primary')} disabled={saving}>
        {saving ? 'Adding…' : label}
      </button>
    </div>
  );
}
