'use client';

import { cn } from '@kwtech/web-ui/react';
import { Building2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { prepareCrmName, prepareCrmNote, prepareCrmTitle } from '../../domain/names.js';
import { prepareCrmCompanyNumber, prepareCrmNickname } from '../../domain/profile.js';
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
import { birthdayFromDraft, type CrmBirthdayDraft, EMPTY_BIRTHDAY, startingCountry } from '../view/profile-view.js';
import { buttonClass, Field, inputClass } from './controls.js';
import { DetailLinesEditor } from './details.js';
import { CompanyDuplicates, ContactDuplicates, useDuplicateHints } from './duplicates.js';
import { RecordFinder } from './finder.js';
import { BirthdayInput, CountrySelect } from './profile-fields.js';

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
  companyCountry = null,
  seed,
  onCreated,
  onCancel,
  onOpenExisting,
}: {
  state: CrmState;
  companyId: string | null;
  companyName: string | null;
  /** The company's country, when opened from its page (#268): where the person starts. */
  companyCountry?: string | null;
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
  const [nickname, setNickname] = useState('');
  const [country, setCountry] = useState<string | null>(() => startingCountry(companyCountry));
  const [birthday, setBirthday] = useState<CrmBirthdayDraft>(EMPTY_BIRTHDAY);
  const [errors, setErrors] = useState<{
    name?: string;
    note?: string;
    title?: string;
    nickname?: string;
    birthday?: string;
  }>({});
  const [saving, setSaving] = useState(false);
  const lineErrors = detailLineErrors(lines);
  const probes = useMemo(() => detailLineProbes(lines), [lines]);
  const hints = useDuplicateHints(state.client, state.scope, 'contact', name, probes);

  async function submit(): Promise<void> {
    const next: typeof errors = {};
    if ('refused' in prepareCrmName(name)) next.name = CRM_REFUSAL_MESSAGES.invalid_name;
    if ('refused' in prepareCrmNote(note)) next.note = CRM_REFUSAL_MESSAGES.invalid_note;
    if ('refused' in prepareCrmTitle(title)) next.title = CRM_REFUSAL_MESSAGES.invalid_title;
    if ('refused' in prepareCrmNickname(nickname)) next.nickname = CRM_REFUSAL_MESSAGES.invalid_nickname;
    const born = birthdayFromDraft(birthday, new Date().getFullYear());
    if ('error' in born) next.birthday = born.error;
    setErrors(next);
    if (Object.keys(next).length > 0 || Object.keys(lineErrors).length > 0 || 'error' in born) return;
    setSaving(true);
    let createdId: string | null = null;
    const ok = await state.run(async (api) => {
      const created = await api.createContact(state.scope, {
        name,
        note,
        nickname,
        countryCode: country ?? '',
        birthday: born.value,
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

      <Field
        label="Nickname (optional)"
        hint="What they are called day to day. Search finds it too."
        error={errors.nickname}
      >
        {(props) => (
          <input
            {...props}
            autoComplete="off"
            className={inputClass}
            placeholder="Gigi, Tita Tina…"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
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
              // Someone at a company in Japan is most likely in Japan (#268); still theirs to change.
              if (row.countryCode) setCountry(row.countryCode);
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

      <Field label="Country" hint="Where they live or are based. Clear it if you do not know.">
        {(props) => <CountrySelect {...props} value={country} onChange={setCountry} />}
      </Field>

      <Field label="Birthday (optional)" hint="The year can be left out." error={errors.birthday}>
        {(props) => <BirthdayInput {...props} value={birthday} onChange={setBirthday} />}
      </Field>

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
  const [country, setCountry] = useState<string | null>(() => startingCountry(null));
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [taxId, setTaxId] = useState('');
  const [errors, setErrors] = useState<{ name?: string; note?: string; registrationNumber?: string; taxId?: string }>(
    {},
  );
  const [saving, setSaving] = useState(false);
  const lineErrors = detailLineErrors(lines);
  const probes = useMemo(() => detailLineProbes(lines), [lines]);
  const hints = useDuplicateHints(state.client, state.scope, 'company', name, probes, {
    countryCode: country,
    registrationNumber,
    taxId,
  });

  async function submit(): Promise<void> {
    const next: typeof errors = {};
    if ('refused' in prepareCrmName(name)) next.name = CRM_REFUSAL_MESSAGES.invalid_name;
    if ('refused' in prepareCrmNote(note)) next.note = CRM_REFUSAL_MESSAGES.invalid_note;
    if ('refused' in prepareCrmCompanyNumber(registrationNumber)) {
      next.registrationNumber = CRM_REFUSAL_MESSAGES.invalid_company_number;
    }
    if ('refused' in prepareCrmCompanyNumber(taxId)) next.taxId = CRM_REFUSAL_MESSAGES.invalid_company_number;
    setErrors(next);
    if (Object.keys(next).length > 0 || Object.keys(lineErrors).length > 0) return;
    setSaving(true);
    let createdId: string | null = null;
    const ok = await state.run(async (api) => {
      createdId = (
        await api.createCompany(state.scope, {
          name,
          note,
          countryCode: country ?? '',
          registrationNumber,
          taxId,
          details: detailLinesInput(lines),
        })
      ).id;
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
      <Field label="Country" hint="Two companies may share a name in different countries.">
        {(props) => <CountrySelect {...props} value={country} onChange={setCountry} />}
      </Field>
      <CompanyNumberFields
        registrationNumber={registrationNumber}
        taxId={taxId}
        errors={errors}
        onRegistrationNumber={setRegistrationNumber}
        onTaxId={setTaxId}
      />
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

/** The org number and the TIN, side by side where there is room (#268). Shared by adding and editing. */
export function CompanyNumberFields({
  registrationNumber,
  taxId,
  errors,
  onRegistrationNumber,
  onTaxId,
}: {
  registrationNumber: string;
  taxId: string;
  errors: { registrationNumber?: string; taxId?: string };
  onRegistrationNumber: (value: string) => void;
  onTaxId: (value: string) => void;
}) {
  return (
    <div className="grid gap-3 @md:grid-cols-2">
      <Field
        label="Org number (optional)"
        hint="Its registration: SEC, DTI, or another country's register."
        error={errors.registrationNumber}
      >
        {(props) => (
          <input
            {...props}
            autoComplete="off"
            className={inputClass}
            placeholder="CS201912345"
            value={registrationNumber}
            onChange={(event) => onRegistrationNumber(event.target.value)}
          />
        )}
      </Field>
      <Field label="TIN (optional)" hint="The tax identification number." error={errors.taxId}>
        {(props) => (
          <input
            {...props}
            autoComplete="off"
            className={inputClass}
            placeholder="123-456-789-000"
            value={taxId}
            onChange={(event) => onTaxId(event.target.value)}
          />
        )}
      </Field>
    </div>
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
