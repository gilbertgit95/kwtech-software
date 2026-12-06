'use client';

import { ConfirmDialog, cn, LIST_ITEM, LIST_KEYS, searchIntoList, useDebouncedValue } from '@kwtech/web-ui/react';
import { Link2, Search, Unlink, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CrmContactView, CrmLinkableMemberView } from '../crm-client.js';
import type { CrmState } from '../use-crm.js';
import { linkedAccountText } from '../view/crm-view.js';
import { Avatar, buttonClass, Chip, inputClass, Section } from './controls.js';

const SEARCH_DEBOUNCE_MS = 250;

/**
 * "Linked account" on a contact's page (#284): which organization member
 * this person IS, for every app. Read by every `crm:use` holder; linking and
 * unlinking need `crm:link_members` (organization level), so for everybody
 * else the section is read-only and says who can.
 */
export function AccountLinkSection({ state, contact }: { state: CrmState; contact: CrmContactView }) {
  const [picking, setPicking] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const canLink = state.canLinkMembers;
  const live = contact.archivedAt === null && contact.mergedIntoId === null;
  const view = linkedAccountText(contact.member, canLink);

  return (
    <Section
      title="Linked account"
      action={
        canLink && contact.member ? (
          <button
            type="button"
            className={buttonClass('ghost', 'h-8 min-h-0 px-2.5 text-xs')}
            onClick={() => setConfirmUnlink(true)}
          >
            <Unlink aria-hidden className="size-3.5" />
            Unlink
          </button>
        ) : canLink && live && !picking ? (
          <button
            type="button"
            className={buttonClass('secondary', 'h-8 min-h-0 px-2.5 text-xs')}
            onClick={() => setPicking(true)}
          >
            <Link2 aria-hidden className="size-3.5" />
            Link account
          </button>
        ) : null
      }
    >
      <div className="flex items-start gap-3">
        {contact.member?.displayName ? (
          <Avatar name={contact.member.displayName} size="sm" />
        ) : (
          <span
            aria-hidden
            className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
          >
            <UserRound className="size-4" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
            <span className="truncate">{view.title}</span>
            {view.chip ? <Chip tone="muted">{view.chip}</Chip> : null}
          </p>
          <p className="text-xs text-muted-foreground">{view.text}</p>
        </div>
      </div>

      {picking && canLink && !contact.member ? (
        <MemberPicker state={state} contact={contact} onDone={() => setPicking(false)} />
      ) : null}

      <ConfirmDialog
        open={confirmUnlink}
        title={`Unlink ${contact.name} from their account?`}
        description={`The apps stop showing ${contact.member?.displayName ?? 'this account'} the records that are ${contact.name}’s, such as payslips. Payslips already given to them stay theirs. They are told.`}
        confirmLabel="Unlink"
        danger
        pending={state.busy}
        onCancel={() => setConfirmUnlink(false)}
        onConfirm={() =>
          void state
            .run(async (api) => {
              await api.unlinkMember(state.scope, contact.id, contact.version);
            })
            .then(() => setConfirmUnlink(false))
        }
      />
    </Section>
  );
}

/** Search the organization's current members by name or e-mail, and pick one. ↑ ↓ and Enter work. */
function MemberPicker({ state, contact, onDone }: { state: CrmState; contact: CrmContactView; onDone: () => void }) {
  const [text, setText] = useState('');
  const query = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  const [members, setMembers] = useState<CrmLinkableMemberView[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let cancelled = false;
    state.client
      .linkableMembers(state.scope, query)
      .then((rows) => {
        if (cancelled) return;
        setMembers(rows);
        setProblem(null);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setMembers([]);
        setProblem(cause instanceof Error ? cause.message : 'Could not load the members.');
      });
    return () => {
      cancelled = true;
    };
  }, [state.client, state.scope, query]);

  const pick = (member: CrmLinkableMemberView) =>
    void state
      .run(async (api) => {
        await api.linkMember(state.scope, contact.id, contact.version, member.userId);
      })
      .then((ok) => {
        if (ok) onDone();
      });

  return (
    <div className="mt-3 flex flex-col gap-2 rounded-lg border border-border bg-background p-2">
      <div className="flex items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Find a member by name or e-mail</span>
          <Search aria-hidden className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <input
            // biome-ignore lint/a11y/noAutofocus: the picker opens on purpose, to type a name.
            autoFocus
            className={cn(inputClass, 'pl-8')}
            placeholder="Find a member by name or e-mail"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={searchIntoList(listRef)}
          />
        </label>
        <button type="button" className={buttonClass('ghost', 'size-9 px-0')} aria-label="Close" onClick={onDone}>
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {problem ? (
        <p role="alert" className="text-xs text-destructive">
          {problem}
        </p>
      ) : null}
      {members === null ? (
        <p className="px-1 py-2 text-xs text-muted-foreground">Loading members…</p>
      ) : members.length === 0 && !problem ? (
        <p className="px-1 py-2 text-xs text-muted-foreground">
          {query ? `No member matches “${query}”.` : 'This organization has no members to link yet. Invite them first.'}
        </p>
      ) : (
        <ul ref={listRef} className="flex max-h-64 flex-col gap-0.5 overflow-y-auto" {...LIST_KEYS}>
          {members.map((member) => {
            const elsewhere = member.linkedContactId !== null && member.linkedContactId !== contact.id;
            return (
              <li key={member.userId}>
                <button
                  type="button"
                  {...LIST_ITEM}
                  disabled={elsewhere || state.busy}
                  onClick={() => pick(member)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left',
                    'hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    'disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent',
                  )}
                >
                  <Avatar name={member.displayName} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{member.displayName}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {elsewhere ? `Linked to ${member.linkedContactName ?? 'another contact'}` : (member.email ?? '')}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
