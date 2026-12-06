'use client';

import { useWorkspaceTimeZone } from '@kwtech/module-kit/react';
import { ConfirmDialog, cn } from '@kwtech/web-ui/react';
import { Archive, ArrowLeft, Building2, History, Link2, Pencil, RotateCcw, Unlink, UserPlus } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { crmCountryName } from '../../domain/countries.js';
import { prepareCrmName, prepareCrmNote, prepareCrmTitle } from '../../domain/names.js';
import { crmBirthdayText, prepareCrmCompanyNumber, prepareCrmNickname } from '../../domain/profile.js';
import { CRM_REFUSAL_MESSAGES, isCrmConflict } from '../../domain/refusals.js';
import type {
  CrmChangeView,
  CrmCompanyView,
  CrmContactDuplicateView,
  CrmContactView,
  CrmDetailInput,
  CrmDetailOwnerInput,
  CrmDetailView,
  CrmMergeView,
  CrmNamePeriodView,
} from '../crm-client.js';
import type { CrmState } from '../use-crm.js';
import { changeSentence } from '../view/crm-view.js';
import { mergeOutcomeText } from '../view/merge.js';
import { birthdayDraftOf, birthdayFromDraft, type CrmBirthdayDraft } from '../view/profile-view.js';
import { AccountLinkSection } from './account-link.js';
import { Avatar, buttonClass, Chip, Field, inputClass, Section, SkeletonRows } from './controls.js';
import { DetailList } from './details.js';
import { CompanyDuplicates, ContactDuplicates } from './duplicates.js';
import { RecordFinder } from './finder.js';
import { CompanyNumberFields } from './forms.js';
import { BirthdayInput, CountrySelect } from './profile-fields.js';

/** Shared by both pages: the detail list's three acts, bound to one owner. */
function detailActs(state: CrmState, owner: CrmDetailOwnerInput) {
  return {
    onAdd: (detail: CrmDetailInput) =>
      state.run(async (api) => {
        await api.addDetail(state.scope, owner, detail);
      }),
    onUpdate: (detail: CrmDetailView, input: { value: string; label: string; primary: boolean }) =>
      state.run(async (api) => {
        await api.updateDetail(state.scope, detail.id, detail.version, input);
      }),
    onArchive: (detail: CrmDetailView, archived: boolean) =>
      state.run(async (api) => {
        await api.setDetailArchived(state.scope, detail.id, detail.version, archived);
      }),
  };
}

/** The top of a record's page: back (in a narrow box), avatar, name, and its actions. */
function RecordHeader({
  name,
  company,
  archived,
  subtitle,
  onBack,
  actions,
}: {
  name: string;
  company: boolean;
  archived: boolean;
  subtitle: ReactNode;
  onBack: () => void;
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <button type="button" className={buttonClass('ghost', 'w-fit px-2 @3xl:hidden')} onClick={onBack}>
        <ArrowLeft aria-hidden className="size-4" />
        Back to the list
      </button>
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={name} company={company} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="break-words text-xl font-semibold tracking-tight">{name}</h2>
          <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            {archived ? <Chip tone="muted">Archived</Chip> : null}
            {subtitle}
          </div>
        </div>
        <div className="flex w-full flex-wrap gap-2 @lg:w-auto">{actions}</div>
      </div>
    </div>
  );
}

/** What an edit sends: the name and note, and the #268 fields of the record's kind. '' clears one. */
type RecordEdit = {
  name: string;
  note: string;
  countryCode: string;
} & ({ nickname: string; birthday: string } | { registrationNumber: string; taxId: string });

/** Rename, note, and the fields beside the name (#268), for `crm:manage`. */
function EditRecord({
  name,
  note,
  countryCode,
  contact,
  company,
  busy,
  onSave,
  onCancel,
}: {
  name: string;
  note: string;
  countryCode: string | null;
  /** A contact's own fields; or… */
  contact?: { nickname: string; birthday: string | null };
  /** …a company's. */
  company?: { registrationNumber: string | null; taxId: string | null };
  busy: boolean;
  onSave: (input: RecordEdit) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState({ name, note });
  const [country, setCountry] = useState<string | null>(countryCode);
  const [nickname, setNickname] = useState(contact?.nickname ?? '');
  const [birthday, setBirthday] = useState<CrmBirthdayDraft>(birthdayDraftOf(contact?.birthday));
  const [registrationNumber, setRegistrationNumber] = useState(company?.registrationNumber ?? '');
  const [taxId, setTaxId] = useState(company?.taxId ?? '');
  const [errors, setErrors] = useState<{
    name?: string;
    note?: string;
    nickname?: string;
    birthday?: string;
    registrationNumber?: string;
    taxId?: string;
  }>({});
  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const next: typeof errors = {};
        if ('refused' in prepareCrmName(draft.name)) next.name = CRM_REFUSAL_MESSAGES.invalid_name;
        if ('refused' in prepareCrmNote(draft.note)) next.note = CRM_REFUSAL_MESSAGES.invalid_note;
        const born = birthdayFromDraft(birthday, new Date().getFullYear());
        if (contact) {
          if ('refused' in prepareCrmNickname(nickname)) next.nickname = CRM_REFUSAL_MESSAGES.invalid_nickname;
          if ('error' in born) next.birthday = born.error;
        }
        if (company) {
          if ('refused' in prepareCrmCompanyNumber(registrationNumber)) {
            next.registrationNumber = CRM_REFUSAL_MESSAGES.invalid_company_number;
          }
          if ('refused' in prepareCrmCompanyNumber(taxId)) next.taxId = CRM_REFUSAL_MESSAGES.invalid_company_number;
        }
        setErrors(next);
        if (Object.keys(next).length > 0) return;
        const base = { ...draft, countryCode: country ?? '' };
        void onSave(
          contact
            ? { ...base, nickname, birthday: 'value' in born ? born.value : '' }
            : { ...base, registrationNumber, taxId },
        );
      }}
    >
      <Field
        label="Name"
        hint="A new name shows at once wherever this record is used: receipts, loans, bookings. The old one stays in its history."
        error={errors.name}
      >
        {(props) => (
          <input
            {...props}
            // biome-ignore lint/a11y/noAutofocus: Edit was pressed to change this.
            autoFocus
            className={inputClass}
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
        )}
      </Field>
      {contact ? (
        <Field label="Nickname" hint="What they are called day to day. Search finds it too." error={errors.nickname}>
          {(props) => (
            <input
              {...props}
              autoComplete="off"
              className={inputClass}
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
            />
          )}
        </Field>
      ) : null}
      <Field label="Country">{(props) => <CountrySelect {...props} value={country} onChange={setCountry} />}</Field>
      {contact ? (
        <Field label="Birthday" hint="The year can be left out." error={errors.birthday}>
          {(props) => <BirthdayInput {...props} value={birthday} onChange={setBirthday} />}
        </Field>
      ) : null}
      {company ? (
        <CompanyNumberFields
          registrationNumber={registrationNumber}
          taxId={taxId}
          errors={errors}
          onRegistrationNumber={setRegistrationNumber}
          onTaxId={setTaxId}
        />
      ) : null}
      <Field label="Note" error={errors.note}>
        {(props) => (
          <textarea
            {...props}
            rows={3}
            className={cn(inputClass, 'resize-y')}
            value={draft.note}
            onChange={(event) => setDraft({ ...draft, note: event.target.value })}
          />
        )}
      </Field>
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

/**
 * The fields beside the name (#268), read-only: only the ones that have a
 * value, so a record with none shows nothing. Edit changes them.
 */
function AboutRecord({ rows }: { rows: ReadonlyArray<{ label: string; value: string | null }> }) {
  const shown = rows.filter((row): row is { label: string; value: string } => Boolean(row.value));
  if (shown.length === 0) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border border-border p-3 text-sm">
      {shown.map((row) => (
        <div key={row.label} className="contents">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 break-words">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function formatDay(iso: string | null, timeZone: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { timeZone, year: 'numeric', month: 'short', day: 'numeric' });
}

/** "Mark Santos — until 10 Dec 2026", the current name last. Shown only once there has been a rename. */
function NameHistory({ periods }: { periods: readonly CrmNamePeriodView[] }) {
  const timeZone = useWorkspaceTimeZone();
  if (periods.length < 2) return null;
  return (
    <Section title="Name history">
      <ol className="flex flex-col gap-1 text-sm">
        {periods.map((period) => (
          <li key={`${period.name}-${period.since ?? ''}`} className="flex flex-wrap gap-x-2">
            <span className={period.until ? 'text-muted-foreground' : 'font-medium'}>{period.name}</span>
            <span className="text-xs text-muted-foreground">
              {period.until ? `until ${formatDay(period.until, timeZone)}` : 'now'}
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/** Every change to the record, for `crm:manage`: who, what, when. Read when opened. */
function ChangeLog({ state, target }: { state: CrmState; target: { contactId?: string; companyId?: string } }) {
  const timeZone = useWorkspaceTimeZone();
  const [rows, setRows] = useState<CrmChangeView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = target.contactId ?? target.companyId ?? '';
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `target`, a fresh object each render.
  useEffect(() => {
    let cancelled = false;
    state.client
      .changes(state.scope, target)
      .then((next) => {
        if (!cancelled) setRows(next);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : 'Could not read the changes.');
      });
    return () => {
      cancelled = true;
    };
  }, [state.client, state.scope, key]);

  return (
    <Section title="Changes">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {rows === null && !error ? <SkeletonRows count={3} /> : null}
      <ol className="flex flex-col gap-1.5">
        {(rows ?? []).map((row) => (
          <li key={row.id} className="flex flex-col text-sm">
            <span>{changeSentence(row)}</span>
            <span className="text-xs text-muted-foreground">
              {row.actorName ?? 'A member'} ·{' '}
              {new Date(row.createdAt).toLocaleString(undefined, { timeZone, dateStyle: 'medium', timeStyle: 'short' })}
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/** The conflict refusal gets a Reload button; every other refusal is just said. */
export function ErrorBanner({ state }: { state: CrmState }) {
  if (!state.error) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2 text-sm"
    >
      <span className="min-w-0 flex-1">{state.error}</span>
      {isCrmConflict(state.error) ? (
        <button
          type="button"
          className={buttonClass('secondary', 'h-8 min-h-0')}
          onClick={() => {
            state.dismissError();
            state.reload();
          }}
        >
          Reload
        </button>
      ) : null}
      <button type="button" className={buttonClass('ghost', 'h-8 min-h-0')} onClick={state.dismissError}>
        Dismiss
      </button>
    </div>
  );
}

/** One contact's page: personal details, each company with its details, history and duplicates. */
export function ContactPage({ state, contact }: { state: CrmState; contact: CrmContactView }) {
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [showLog, setShowLog] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [unlinking, setUnlinking] = useState<CrmContactView['companies'][number] | null>(null);
  /** The duplicate about to be merged into this contact (#256). */
  const [merging, setMerging] = useState<CrmContactDuplicateView | null>(null);
  const [mergeNote, setMergeNote] = useState<string | null>(null);
  const [unfinished, setUnfinished] = useState<readonly CrmMergeView[]>([]);
  const live = contact.archivedAt === null;

  // Merges this contact is part of that still wait for an app: offered to finish. `crm:manage` only.
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again whenever the contact changes (its version).
  useEffect(() => {
    if (!state.canManage) return;
    let cancelled = false;
    state.client
      .unfinishedMerges(state.scope, contact.id)
      .then((rows) => {
        if (!cancelled) setUnfinished(rows);
      })
      // A hint, never a blocker: without it the page works as before.
      .catch(() => {
        if (!cancelled) setUnfinished([]);
      });
    return () => {
      cancelled = true;
    };
  }, [state.client, state.scope, state.canManage, contact.id, contact.version]);

  const merge = (keptContactId: string, mergedContactId: string) =>
    state.run(async (api) => {
      const outcome = await api.mergeContacts(state.scope, keptContactId, mergedContactId);
      setMergeNote(mergeOutcomeText(outcome));
      setUnfinished(outcome.completed ? [] : [outcome]);
    });
  const linked = contact.companies.filter((link) => link.archivedAt === null);
  const unlinked = contact.companies.filter((link) => link.archivedAt !== null);
  const canAdd = state.canUse && live;

  return (
    <div className="flex flex-col gap-3">
      <RecordHeader
        name={contact.name}
        company={false}
        archived={!live}
        onBack={() => state.open({ kind: 'none' })}
        subtitle={
          linked.length > 0 ? (
            <span className="truncate">{linked.map((link) => link.companyName).join(' · ')}</span>
          ) : (
            <span>Personal contact</span>
          )
        }
        actions={
          state.canManage ? (
            <>
              {live ? (
                <button type="button" className={buttonClass('secondary')} onClick={() => setEditing(true)}>
                  <Pencil aria-hidden className="size-4" />
                  Edit
                </button>
              ) : null}
              <button
                type="button"
                className={buttonClass('secondary')}
                aria-pressed={showLog}
                onClick={() => setShowLog(!showLog)}
              >
                <History aria-hidden className="size-4" />
                Changes
              </button>
              <button
                type="button"
                className={buttonClass(live ? 'danger' : 'secondary')}
                onClick={() =>
                  live
                    ? setConfirmArchive(true)
                    : void state.run(async (api) => {
                        await api.setContactArchived(state.scope, contact.id, contact.version, false);
                      })
                }
              >
                {live ? <Archive aria-hidden className="size-4" /> : <RotateCcw aria-hidden className="size-4" />}
                {live ? 'Archive' : 'Restore'}
              </button>
            </>
          ) : null
        }
      />

      {contact.mergedIntoId ? (
        <p className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-2 text-sm text-muted-foreground">
          Merged into another contact: their details, companies and every record that named them are there now.
          <button
            type="button"
            className={buttonClass('secondary', 'h-8 min-h-0 px-2.5 text-xs')}
            onClick={() => state.open({ kind: 'contact', id: contact.mergedIntoId ?? contact.id })}
          >
            Open it
          </button>
        </p>
      ) : null}

      {mergeNote ? (
        <p role="status" className="rounded-lg border border-border bg-card p-2 text-sm">
          {mergeNote}
        </p>
      ) : null}

      {state.canManage && unfinished.length > 0 ? (
        <div className="flex flex-col gap-1.5 rounded-lg border border-status-warning/40 bg-status-warning/10 p-2 text-sm">
          <p>
            A merge is not finished: some app has not moved its records yet. Until it does, they still show the kept
            contact.
          </p>
          {unfinished.map((row) => (
            <button
              key={row.id}
              type="button"
              className={cn(buttonClass('secondary', 'h-8 min-h-0 px-2.5 text-xs'), 'self-start')}
              disabled={state.busy}
              onClick={() => void merge(row.keptContactId, row.mergedContactId)}
            >
              Finish merging
            </button>
          ))}
        </div>
      ) : null}

      {!live && !contact.mergedIntoId ? (
        <p className="rounded-lg bg-muted p-2 text-sm text-muted-foreground">
          Archived: not offered when picking a customer, borrower or supplier. Records that already name them still show
          them.{state.canManage ? '' : ' Someone who manages the CRM can restore them.'}
        </p>
      ) : null}

      {editing ? (
        <EditRecord
          name={contact.name}
          note={contact.note}
          countryCode={contact.countryCode}
          contact={{ nickname: contact.nickname, birthday: contact.birthday }}
          busy={state.busy}
          onCancel={() => setEditing(false)}
          onSave={async (input) => {
            const ok = await state.run(async (api) => {
              await api.updateContact(state.scope, contact.id, contact.version, {
                name: input.name,
                note: input.note,
                countryCode: input.countryCode,
                ...('nickname' in input ? { nickname: input.nickname, birthday: input.birthday } : {}),
              });
            });
            if (ok) setEditing(false);
          }}
        />
      ) : (
        <>
          <AboutRecord
            rows={[
              { label: 'Nickname', value: contact.nickname || null },
              { label: 'Country', value: crmCountryName(contact.countryCode) || null },
              { label: 'Birthday', value: crmBirthdayText(contact.birthday) || null },
            ]}
          />
          {contact.note ? (
            <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-2 text-sm">{contact.note}</p>
          ) : null}
        </>
      )}

      <Section title="Personal">
        <DetailList
          details={contact.details}
          canManage={state.canManage && live}
          canAdd={canAdd}
          busy={state.busy}
          emptyText="No personal phone, e-mail or address yet."
          {...detailActs(state, { contactId: contact.id })}
        />
      </Section>

      {linked.map((link) => (
        <Section
          key={link.id}
          title={link.companyName}
          action={
            <span className="flex items-center gap-1">
              {link.title ? <Chip>{link.title}</Chip> : null}
              <button
                type="button"
                className={buttonClass('ghost', 'h-8 min-h-0 px-2 text-xs')}
                onClick={() => state.open({ kind: 'company', id: link.companyId })}
              >
                <Building2 aria-hidden className="size-3.5" />
                Open
              </button>
              {state.canManage ? (
                <button
                  type="button"
                  className={buttonClass('ghost', 'h-8 min-h-0 px-2 text-xs')}
                  aria-label={`Unlink ${contact.name} from ${link.companyName}`}
                  onClick={() => setUnlinking(link)}
                >
                  <Unlink aria-hidden className="size-3.5" />
                </button>
              ) : null}
            </span>
          }
        >
          {state.canManage ? <TitleEditor state={state} link={link} /> : null}
          <DetailList
            details={link.details}
            canManage={state.canManage && live}
            canAdd={canAdd}
            busy={state.busy}
            emptyText={`No phone or e-mail of theirs at ${link.companyName}. Their personal ones are used there.`}
            {...detailActs(state, { companyContactId: link.id })}
          />
        </Section>
      ))}

      {canAdd ? (
        linking ? (
          <Section title="Link to a company" action={<CloseButton onClick={() => setLinking(false)} />}>
            <LinkTitleField value={linkTitle} onChange={setLinkTitle} />
            <RecordFinder
              client={state.client}
              scope={state.scope}
              kind="company"
              label="Find the company"
              exclude={linked.map((link) => link.companyId)}
              onPick={(company) =>
                void state
                  .run(async (api) => {
                    await api.link(state.scope, contact.id, company.id, linkTitle.trim() || undefined);
                    setLinkTitle('');
                  })
                  .then((ok) => {
                    if (ok) setLinking(false);
                  })
              }
            />
          </Section>
        ) : (
          <button type="button" className={buttonClass('secondary', 'w-fit')} onClick={() => setLinking(true)}>
            <Link2 aria-hidden className="size-4" />
            Link to a company
          </button>
        )
      ) : null}

      {unlinked.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Unlinked from {unlinked.map((link) => link.companyName).join(', ')}. Linking again brings back their details
          there.
        </p>
      ) : null}

      <AccountLinkSection state={state} contact={contact} />

      <Section title="How to pick them">
        <p className="mb-2 text-xs text-muted-foreground">
          Point of sale, bookings, loans and deliveries offer them as:
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {contact.entries.map((entry) => (
            <li key={entry.companyContactId ?? 'personal'}>
              <Chip tone={entry.companyId ? 'neutral' : 'primary'}>{entry.label}</Chip>
            </li>
          ))}
        </ul>
      </Section>

      <NameHistory periods={contact.nameHistory} />

      <ContactDuplicates
        duplicates={contact.duplicates}
        actionLabel="Open"
        onUse={(entry) => state.open({ kind: 'contact', id: entry.contactId })}
        onMerge={state.canManage && live ? (duplicate) => setMerging(duplicate) : undefined}
      />

      {showLog && state.canManage ? <ChangeLog state={state} target={{ contactId: contact.id }} /> : null}

      <ConfirmDialog
        open={merging !== null}
        title={merging ? `Merge ${merging.name} into ${contact.name}?` : 'Merge?'}
        description={`${merging?.name ?? 'They'}'s phones, e-mails, addresses and companies move to ${contact.name}, and every order, loan, investor, booking and delivery that names them will name ${contact.name}. What those records said at the time stays as it was. ${merging?.name ?? 'The other contact'} is archived, pointing here. A merge cannot be undone.`}
        confirmLabel="Merge"
        danger
        pending={state.busy}
        onCancel={() => setMerging(null)}
        onConfirm={() => {
          const duplicate = merging;
          if (!duplicate) return;
          void merge(contact.id, duplicate.contactId).then(() => setMerging(null));
        }}
      />
      <ConfirmDialog
        open={confirmArchive}
        title={`Archive ${contact.name}?`}
        description="They stop being offered when someone picks a customer, borrower or supplier. Every order, loan and booking that names them keeps showing them. You can restore them later."
        confirmLabel="Archive"
        pending={state.busy}
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() =>
          void state
            .run(async (api) => {
              await api.setContactArchived(state.scope, contact.id, contact.version, true);
            })
            .then(() => setConfirmArchive(false))
        }
      />
      <ConfirmDialog
        open={unlinking !== null}
        title={unlinking ? `Unlink from ${unlinking.companyName}?` : 'Unlink?'}
        description={`“${contact.name} (${unlinking?.companyName ?? ''})” stops being offered when picking. Records already made that way keep showing it. Linking again brings back their details there.`}
        confirmLabel="Unlink"
        pending={state.busy}
        onCancel={() => setUnlinking(null)}
        onConfirm={() => {
          const link = unlinking;
          if (!link) return;
          void state
            .run(async (api) => {
              await api.setLinkArchived(state.scope, link.id, link.version, true);
            })
            .then(() => setUnlinking(null));
        }}
      />
    </div>
  );
}

/** A contact's title at one company, edited in place by `crm:manage`. */
function TitleEditor({ state, link }: { state: CrmState; link: { id: string; title: string; version: number } }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(link.title);
  const [error, setError] = useState<string | null>(null);
  if (!editing) {
    return (
      <button
        type="button"
        className={buttonClass('ghost', 'mb-1 h-7 min-h-0 px-1 text-xs')}
        onClick={() => setEditing(true)}
      >
        <Pencil aria-hidden className="size-3" />
        {link.title ? 'Change title' : 'Add a title'}
      </button>
    );
  }
  return (
    <form
      className="mb-2 flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if ('refused' in prepareCrmTitle(title)) {
          setError(CRM_REFUSAL_MESSAGES.invalid_title);
          return;
        }
        void state
          .run(async (api) => {
            await api.updateLink(state.scope, link.id, link.version, title);
          })
          .then((ok) => {
            if (ok) setEditing(false);
          });
      }}
    >
      <input
        // biome-ignore lint/a11y/noAutofocus: the person asked to edit this.
        autoFocus
        aria-label="Title at the company"
        aria-invalid={Boolean(error)}
        className={cn(inputClass, 'min-w-0 flex-1')}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <button type="submit" className={buttonClass('primary', 'h-9')} disabled={state.busy}>
        Save
      </button>
      <button type="button" className={buttonClass('ghost', 'h-9')} onClick={() => setEditing(false)}>
        Cancel
      </button>
      {error ? (
        <p role="alert" className="w-full text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}

/**
 * The title to link with, typed BEFORE picking (#268): picking links at once,
 * so the title has to be there already. Optional; changed later in place.
 */
function LinkTitleField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const error = 'refused' in prepareCrmTitle(value) ? CRM_REFUSAL_MESSAGES.invalid_title : undefined;
  return (
    <Field label="Title at the company (optional)" hint="Owner, purchasing, cashier… Then pick below." error={error}>
      {(props) => (
        <input
          {...props}
          autoComplete="off"
          className={inputClass}
          placeholder="Owner, purchasing…"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={buttonClass('ghost', 'h-8 min-h-0 px-2 text-xs')} onClick={onClick}>
      Cancel
    </button>
  );
}

/** One company's page: its own details, its people (each with their details there), history, duplicates. */
export function CompanyPage({ state, company }: { state: CrmState; company: CrmCompanyView }) {
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [showLog, setShowLog] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const live = company.archivedAt === null;
  const people = company.contacts.filter((link) => link.archivedAt === null);
  const canAdd = state.canUse && live;

  return (
    <div className="flex flex-col gap-3">
      <RecordHeader
        name={company.name}
        company
        archived={!live}
        onBack={() => state.open({ kind: 'none' })}
        subtitle={<span>{people.length === 1 ? '1 person' : `${people.length} people`}</span>}
        actions={
          state.canManage ? (
            <>
              {live ? (
                <button type="button" className={buttonClass('secondary')} onClick={() => setEditing(true)}>
                  <Pencil aria-hidden className="size-4" />
                  Edit
                </button>
              ) : null}
              <button
                type="button"
                className={buttonClass('secondary')}
                aria-pressed={showLog}
                onClick={() => setShowLog(!showLog)}
              >
                <History aria-hidden className="size-4" />
                Changes
              </button>
              <button
                type="button"
                className={buttonClass(live ? 'danger' : 'secondary')}
                onClick={() =>
                  live
                    ? setConfirmArchive(true)
                    : void state.run(async (api) => {
                        await api.setCompanyArchived(state.scope, company.id, company.version, false);
                      })
                }
              >
                {live ? <Archive aria-hidden className="size-4" /> : <RotateCcw aria-hidden className="size-4" />}
                {live ? 'Archive' : 'Restore'}
              </button>
            </>
          ) : null
        }
      />

      {editing ? (
        <EditRecord
          name={company.name}
          note={company.note}
          countryCode={company.countryCode}
          company={{ registrationNumber: company.registrationNumber, taxId: company.taxId }}
          busy={state.busy}
          onCancel={() => setEditing(false)}
          onSave={async (input) => {
            const ok = await state.run(async (api) => {
              await api.updateCompany(state.scope, company.id, company.version, {
                name: input.name,
                note: input.note,
                countryCode: input.countryCode,
                ...('taxId' in input ? { registrationNumber: input.registrationNumber, taxId: input.taxId } : {}),
              });
            });
            if (ok) setEditing(false);
          }}
        />
      ) : (
        <>
          <AboutRecord
            rows={[
              { label: 'Country', value: crmCountryName(company.countryCode) || null },
              { label: 'Org number', value: company.registrationNumber },
              { label: 'TIN', value: company.taxId },
            ]}
          />
          {company.note ? (
            <p className="whitespace-pre-wrap rounded-lg bg-muted/50 p-2 text-sm">{company.note}</p>
          ) : null}
        </>
      )}

      <Section title="Company details">
        <DetailList
          details={company.details}
          canManage={state.canManage && live}
          canAdd={canAdd}
          busy={state.busy}
          emptyText="No telephone, e-mail or address of the company yet."
          {...detailActs(state, { companyId: company.id })}
        />
      </Section>

      <Section
        title="People"
        action={
          canAdd ? (
            <span className="flex gap-1">
              <button
                type="button"
                className={buttonClass('ghost', 'h-8 min-h-0 px-2 text-xs')}
                onClick={() =>
                  state.open({
                    kind: 'new_contact',
                    companyId: company.id,
                    companyName: company.name,
                    companyCountry: company.countryCode,
                    seed: '',
                  })
                }
              >
                <UserPlus aria-hidden className="size-3.5" />
                New person
              </button>
              <button
                type="button"
                className={buttonClass('ghost', 'h-8 min-h-0 px-2 text-xs')}
                onClick={() => setLinking(true)}
              >
                <Link2 aria-hidden className="size-3.5" />
                Link someone
              </button>
            </span>
          ) : null
        }
      >
        {linking ? (
          <div className="mb-3 flex flex-col gap-2 rounded-lg border border-border p-2">
            <LinkTitleField value={linkTitle} onChange={setLinkTitle} />
            <RecordFinder
              client={state.client}
              scope={state.scope}
              kind="contact"
              label="Find the person"
              exclude={people.map((link) => link.contactId)}
              onPick={(contact) =>
                void state
                  .run(async (api) => {
                    await api.link(state.scope, contact.id, company.id, linkTitle.trim() || undefined);
                    setLinkTitle('');
                  })
                  .then((ok) => {
                    if (ok) setLinking(false);
                  })
              }
            />
            <CloseButton onClick={() => setLinking(false)} />
          </div>
        ) : null}
        {people.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody is linked to this company yet.</p>
        ) : null}
        <ul className="flex flex-col divide-y divide-border">
          {people.map((link) => (
            <li key={link.id} className="flex flex-col gap-1 py-2">
              <button
                type="button"
                className="flex items-center gap-2 rounded-md text-left hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => state.open({ kind: 'contact', id: link.contactId })}
              >
                <Avatar name={link.contactName} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{link.contactName}</span>
                {link.title ? <Chip>{link.title}</Chip> : null}
                {link.contactArchived ? <Chip tone="muted">Archived</Chip> : null}
              </button>
              <div className="pl-9">
                {state.canManage && live && !link.contactArchived ? <TitleEditor state={state} link={link} /> : null}
                <DetailList
                  details={link.details}
                  canManage={state.canManage && live}
                  canAdd={canAdd && !link.contactArchived}
                  busy={state.busy}
                  emptyText="No details of theirs here; their personal ones are used."
                  {...detailActs(state, { companyContactId: link.id })}
                />
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <NameHistory periods={company.nameHistory} />

      <CompanyDuplicates
        duplicates={company.duplicates}
        actionLabel="Open"
        onUse={(id) => state.open({ kind: 'company', id })}
      />

      {showLog && state.canManage ? <ChangeLog state={state} target={{ companyId: company.id }} /> : null}

      <ConfirmDialog
        open={confirmArchive}
        title={`Archive ${company.name}?`}
        description="Its people stop being offered as “at this company” when someone picks. Records that already name it keep showing it. You can restore it later."
        confirmLabel="Archive"
        pending={state.busy}
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() =>
          void state
            .run(async (api) => {
              await api.setCompanyArchived(state.scope, company.id, company.version, true);
            })
            .then(() => setConfirmArchive(false))
        }
      />
    </div>
  );
}
