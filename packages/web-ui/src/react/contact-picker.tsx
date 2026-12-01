'use client';

import { ChevronDown, Search, UserPlus, X } from 'lucide-react';
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { BottomSheet } from './bottom-sheet.js';
import {
  type ContactPickerDraft,
  type ContactPickerDuplicate,
  type ContactPickerEntry,
  type ContactPickerGroup,
  type ContactPickerValue,
  chosenDetail,
  contactInitials,
  detailChoiceLabel,
  draftFromSearch,
  duplicateReasonText,
  entryChip,
  entryHint,
  entryKey,
  flattenEntries,
  highlightParts,
  reachDetails,
} from './contact-picker-rules.js';
import { nextListIndex } from './list-keys.js';
import { Popover } from './popover.js';
import { useDebouncedValue } from './use-debounced-value.js';
import { cn } from './utils.js';

/** Adding from the picker: the possible duplicates of what is typed, and the add itself. */
export interface ContactPickerAdding {
  /** Possible duplicates of the draft so far — a hint, never a blocker. */
  duplicates: (draft: ContactPickerDraft) => Promise<readonly ContactPickerDuplicate[]>;
  /** Adds the contact and answers with the entry to pick. Throws with the sentence to show (the plan's cap, the throttle). */
  create: (draft: ContactPickerDraft) => Promise<ContactPickerEntry>;
}

export interface ContactPickerProps {
  /** The field's label, and the sheet's title: "Customer", "Borrower", "Supplier". */
  label: string;
  value: ContactPickerValue | null;
  /** A pick, a different number chosen, or null when cleared. */
  onChange: (value: ContactPickerValue | null) => void;
  /** Live contacts matching the text; '' answers the recently used ones. Throws with the sentence to show. */
  search: (text: string) => Promise<readonly ContactPickerGroup[]>;
  /** Omitted: the person may pick but not add. */
  adding?: ContactPickerAdding | null | undefined;
  /** `auto` (the default): a bottom sheet on a narrow or touch screen, a popover under the field elsewhere. */
  layout?: 'auto' | 'popover' | 'sheet';
  disabled?: boolean;
  /** What the empty field says: "Walk-in — pick a customer". */
  placeholder?: string;
  /** May the pick be cleared with ×? Default true. */
  clearable?: boolean;
  /** Opens the picker as soon as it is drawn: a dialog that is only the picker. */
  openOnMount?: boolean;
  className?: string;
}

/** How long typing must pause before a search is sent. */
const SEARCH_DEBOUNCE_MS = 200;
/** Below this width the picker opens as a bottom sheet (`layout="auto"`). Tailwind's `sm`. */
const SHEET_BELOW_PX = 640;

type Read =
  | { state: 'loading'; text: string }
  | { state: 'ready'; text: string; groups: readonly ContactPickerGroup[] }
  | { state: 'failed'; text: string; message: string };

/**
 * PICKING A CONTACT (#252): a customer at the till, a borrower, an investor, a
 * booking's customer, a supplier. One component everywhere, so learning it
 * once is enough — and it knows nothing about the CRM: each module hands it
 * `search` and `adding`, wired to its own GraphQL operations.
 *
 * - **A computer:** a popover under the field, the search box focused. ↑ ↓
 *   move, Enter picks, Esc closes; the mouse works all the way too.
 * - **A phone:** a tall bottom sheet with the search at the top and Add fixed
 *   at the bottom; rows at least 44 px; swipe down or Back to close.
 * - **Before typing:** recently used contacts. **Typing:** debounced, an older
 *   answer never overwrites a newer one; results grouped by person, one row
 *   per entry ("Personal", "Company A"), the match highlighted, the phone or
 *   e-mail that tells two Marks apart.
 * - **Adding** without leaving: the last row adds what was typed — as the
 *   name, or as the phone or e-mail when it looks like one — with possible
 *   duplicates shown as it is typed, each with "Use this one".
 * - **After picking:** a chip with the name, Personal or the company, and the
 *   number in use; "Use:" chooses another when the entry has several.
 * - **Every state says what is happening:** loading, nothing found, a failure
 *   in the module's own words (the plan's cap, the throttle, the CRM
 *   unreachable) — and that the person can carry on without a contact.
 *
 * ARIA: the search box is a combobox owning a listbox; the active row is its
 * `aria-activedescendant`, so the focus never leaves the box while choosing.
 */
export function ContactPicker({
  label,
  value,
  onChange,
  search,
  adding = null,
  layout = 'auto',
  disabled = false,
  placeholder = 'Search name, company, phone or e-mail',
  clearable = true,
  openOnMount = false,
  className,
}: ContactPickerProps) {
  const [open, setOpen] = useState(false);
  const [asSheet, setAsSheet] = useState(layout === 'sheet');
  const trigger = useRef<HTMLButtonElement>(null);
  const fieldId = useId();

  const show = () => {
    if (disabled) return;
    setAsSheet(layout === 'sheet' || (layout === 'auto' && isNarrowScreen()));
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };
  const pick = (entry: ContactPickerEntry) => {
    onChange({ entry, detailId: chosenDetail({ entry, detailId: null })?.id ?? null });
    close(true);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: once, as it is drawn — not again when the layout prop changes.
  useEffect(() => {
    if (openOnMount) show();
  }, []);

  const panel = open ? (
    <PickerPanel label={label} search={search} adding={adding} onPick={pick} sheet={asSheet} current={value} />
  ) : null;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {value ? (
        <PickedChip
          value={value}
          triggerRef={trigger}
          fieldId={fieldId}
          label={label}
          disabled={disabled}
          clearable={clearable}
          onOpen={show}
          onClear={() => onChange(null)}
          onDetail={(detailId) => onChange({ entry: value.entry, detailId })}
        />
      ) : (
        <button
          ref={trigger}
          id={fieldId}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${label}: none picked. ${placeholder}`}
          onClick={show}
          className={cn(
            'flex min-h-11 w-full items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-left text-sm text-muted-foreground shadow-xs',
            'hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
          )}
        >
          <Search aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">{placeholder}</span>
        </button>
      )}

      {asSheet ? (
        <BottomSheet open={open} onClose={() => close(true)} title={label}>
          {panel}
        </BottomSheet>
      ) : (
        <Popover
          open={open}
          anchor={trigger}
          onClose={(reason) => close(reason === 'key')}
          matchWidth
          role="dialog"
          aria-label={label}
          className="w-[min(28rem,calc(100vw-1rem))]"
        >
          {panel}
        </Popover>
      )}
    </div>
  );
}

/**
 * Whether the picker should rise as a sheet: a phone-narrow screen, or any
 * touch screen. ⚠ A tablet too: `Popover` closes on a window resize, and the
 * on-screen keyboard rising as the search takes the focus IS a resize, so a
 * popover on a tablet would close the moment it was typed into. False where
 * the question cannot be asked.
 */
function isNarrowScreen(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(`(max-width: ${SHEET_BELOW_PX - 1}px), (pointer: coarse)`).matches
    : false;
}

/** The field once something is picked: who, as what, by which number — and how to change each. */
function PickedChip({
  value,
  triggerRef,
  fieldId,
  label,
  disabled,
  clearable,
  onOpen,
  onClear,
  onDetail,
}: {
  value: ContactPickerValue;
  triggerRef: RefObject<HTMLButtonElement | null>;
  fieldId: string;
  label: string;
  disabled: boolean;
  clearable: boolean;
  onOpen: () => void;
  onClear: () => void;
  onDetail: (detailId: string) => void;
}) {
  const { entry } = value;
  const choices = reachDetails(entry);
  const using = chosenDetail(value);
  const selectId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-stretch gap-1">
        <button
          ref={triggerRef}
          id={fieldId}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-label={`${label}: ${entry.label}${using ? `, ${using.value}` : ''}. Change`}
          onClick={onOpen}
          className={cn(
            'flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-md border border-input bg-background px-2.5 py-1.5 text-left text-sm shadow-xs',
            'hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
          )}
        >
          <Avatar name={entry.contactName} />
          <span className="flex min-w-0 flex-col">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-medium">{entry.contactName}</span>
              <Chip>{entryChip(entry)}</Chip>
            </span>
            <span className="truncate text-xs text-muted-foreground">{using?.value ?? 'No phone or e-mail'}</span>
          </span>
        </button>
        {clearable ? (
          <button
            type="button"
            disabled={disabled}
            aria-label={`Clear ${label.toLocaleLowerCase()}`}
            onClick={onClear}
            className="grid w-11 shrink-0 place-items-center rounded-md border border-input text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
      {choices.length > 1 ? (
        <label htmlFor={selectId} className="flex items-center gap-2 text-xs text-muted-foreground">
          Use:
          <span className="relative min-w-0 flex-1">
            <select
              id={selectId}
              disabled={disabled}
              value={using?.id ?? ''}
              onChange={(event) => onDetail(event.target.value)}
              className="h-9 w-full appearance-none truncate rounded-md border border-input bg-background pl-2 pr-7 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {choices.map((detail) => (
                <option key={detail.id} value={detail.id}>
                  {detailChoiceLabel(detail)}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-2.5 size-4 text-muted-foreground"
            />
          </span>
        </label>
      ) : null}
    </div>
  );
}

/** What opens: the search and its results, or the add form. */
function PickerPanel({
  label,
  search,
  adding,
  onPick,
  sheet,
  current,
}: {
  label: string;
  search: ContactPickerProps['search'];
  adding: ContactPickerAdding | null;
  onPick: (entry: ContactPickerEntry) => void;
  sheet: boolean;
  current: ContactPickerValue | null;
}) {
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<ContactPickerDraft | null>(null);
  if (draft && adding) {
    return (
      <AddForm
        label={label}
        initial={draft}
        adding={adding}
        onBack={() => setDraft(null)}
        onPick={onPick}
        sheet={sheet}
      />
    );
  }
  return (
    <SearchPanel
      label={label}
      text={text}
      onText={setText}
      search={search}
      canAdd={adding !== null}
      onAdd={() => setDraft(draftFromSearch(text))}
      onPick={onPick}
      sheet={sheet}
      current={current}
    />
  );
}

function SearchPanel({
  label,
  text,
  onText,
  search,
  canAdd,
  onAdd,
  onPick,
  sheet,
  current,
}: {
  label: string;
  text: string;
  onText: (text: string) => void;
  search: ContactPickerProps['search'];
  canAdd: boolean;
  onAdd: () => void;
  onPick: (entry: ContactPickerEntry) => void;
  sheet: boolean;
  current: ContactPickerValue | null;
}) {
  const settled = useDebouncedValue(text.trim(), SEARCH_DEBOUNCE_MS);
  const [read, setRead] = useState<Read>({ state: 'loading', text: '' });
  const [active, setActive] = useState<number | null>(null);
  const listId = useId();
  const optionId = (index: number) => `${listId}-o${index}`;
  const inputRef = useRef<HTMLInputElement>(null);

  /*
   * The search takes the focus as it opens — ONE FRAME LATER, not with
   * `autoFocus`: in a sheet, the native `<dialog>`'s `showModal()` runs after
   * this panel mounts and moves the focus to its first button (Close), so a
   * phone opened with the keyboard down and nothing to type into.
   */
  useEffect(() => {
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  // ⚠ ONLY THE LATEST ANSWER LANDS: a slow "ma" arriving after "mark" must not replace it.
  useEffect(() => {
    let cancelled = false;
    setRead({ state: 'loading', text: settled });
    search(settled)
      .then((groups) => {
        if (!cancelled) setRead({ state: 'ready', text: settled, groups });
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        const message = cause instanceof Error ? cause.message : `Could not search for a ${label.toLocaleLowerCase()}.`;
        setRead({ state: 'failed', text: settled, message });
      });
    setActive(null);
    return () => {
      cancelled = true;
    };
  }, [search, settled, label]);

  const groups = read.state === 'ready' ? read.groups : [];
  const entries = flattenEntries(groups);
  // The Add row is the last option, so ↓ reaches it like any other.
  const optionCount = entries.length + (canAdd ? 1 : 0);
  const addIndex = canAdd ? entries.length : -1;
  const typing = text.trim() !== '';

  const choose = (index: number) => {
    if (index === addIndex) {
      onAdd();
      return;
    }
    const entry = entries[index];
    if (entry) onPick(entry);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const moves: Record<string, 'up' | 'down' | 'first' | 'last'> = {
      ArrowDown: 'down',
      ArrowUp: 'up',
      PageDown: 'last',
      PageUp: 'first',
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      setActive(
        nextListIndex(
          Array.from({ length: optionCount }, () => true),
          active,
          move,
        ),
      );
      return;
    }
    // ⚠ Enter picks only a row reached with ↑ ↓: nothing is pre-chosen, so "Ana" never becomes "Ana Cruz" by accident.
    if (event.key === 'Enter' && active !== null) {
      event.preventDefault();
      choose(active);
    }
  };

  let index = -1;
  const addRow = canAdd ? (
    <AddRow
      id={optionId(addIndex)}
      active={active === addIndex}
      text={text.trim()}
      onClick={() => choose(addIndex)}
      sheet={sheet}
    />
  ) : null;

  return (
    <div className={cn('flex min-h-0 flex-col', sheet ? 'gap-2' : 'max-h-[inherit]')}>
      <div className={cn('relative shrink-0', sheet ? 'px-1' : 'border-b border-border p-2')}>
        <Search
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground',
            sheet ? 'left-4' : 'left-5',
          )}
        />
        <input
          type="search"
          role="combobox"
          aria-label={`Search for a ${label.toLocaleLowerCase()}`}
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active === null ? undefined : optionId(active)}
          ref={inputRef}
          // Digits bring the phone's number pad only in the add form: here a name is as likely as a number.
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          placeholder="Name, company, phone or e-mail"
          value={text}
          onChange={(event) => onText(event.target.value)}
          onKeyDown={onKeyDown}
          className="h-11 w-full rounded-md border border-input bg-background pl-9 pr-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className={cn('min-h-0 overflow-y-auto overscroll-contain', sheet ? 'px-1' : 'p-1')}>
        <p aria-live="polite" className="sr-only">
          {statusText(read, typing, entries.length)}
        </p>
        {/* Above the list, so the reason is read before the Add row under it. */}
        <EmptyState read={read} typing={typing} canAdd={canAdd} label={label} />
        <div id={listId} role="listbox" aria-label={label} className="flex flex-col">
          {read.state === 'ready' && groups.length > 0 ? (
            <p className="px-2 pb-1 pt-1.5 text-xs font-medium text-muted-foreground">
              {read.text === '' ? 'Recently used' : 'Matches'}
            </p>
          ) : null}
          {groups.map((group) => (
            // biome-ignore lint/a11y/useSemanticElements: ARIA's listbox groups its options with role="group"; a <fieldset> groups form controls, which these rows are not.
            <div key={group.contactId} role="group" aria-label={group.name} className="flex flex-col">
              {group.entries.map((entry, position) => {
                index += 1;
                const at = index;
                return (
                  <EntryRow
                    key={entryKey(entry)}
                    id={optionId(at)}
                    entry={entry}
                    first={position === 0}
                    term={read.text}
                    active={active === at}
                    selected={current !== null && entryKey(current.entry) === entryKey(entry)}
                    onClick={() => choose(at)}
                  />
                );
              })}
            </div>
          ))}
          {sheet ? null : addRow}
        </div>
      </div>

      {sheet && addRow ? (
        <div className="sticky bottom-0 shrink-0 border-t border-border bg-card px-1 pt-2">{addRow}</div>
      ) : null}
    </div>
  );
}

/** What the screen reader hears when the list changes. */
function statusText(read: Read, typing: boolean, count: number): string {
  if (read.state === 'loading') return 'Searching…';
  if (read.state === 'failed') return read.message;
  if (count === 0) return typing ? 'No one matches.' : 'No recently used contacts.';
  return `${count} ${count === 1 ? 'entry' : 'entries'}. Use the arrow keys to choose, Enter to pick.`;
}

/** Loading, nothing found, or a failure — each saying what to do next. */
function EmptyState({ read, typing, canAdd, label }: { read: Read; typing: boolean; canAdd: boolean; label: string }) {
  if (read.state === 'loading') {
    return (
      <div aria-hidden="true" className="flex flex-col gap-1 p-1">
        {['a', 'b', 'c'].map((key) => (
          <div key={key} className="flex items-center gap-3 rounded-md px-2 py-2">
            <span className="size-8 shrink-0 animate-pulse rounded-full bg-muted" />
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="h-3 w-2/5 animate-pulse rounded bg-muted" />
              <span className="h-2.5 w-1/4 animate-pulse rounded bg-muted" />
            </span>
          </div>
        ))}
      </div>
    );
  }
  if (read.state === 'failed') {
    return (
      <p
        role="alert"
        className="m-1 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
      >
        {read.message} You can carry on without a {label.toLocaleLowerCase()}.
      </p>
    );
  }
  if (read.groups.length > 0) return null;
  if (typing) {
    return (
      <p className="px-3 py-3 text-sm text-muted-foreground">
        No one matches “{read.text}”.
        {canAdd ? ' Add them as a new contact below.' : ' Check the spelling, or try a phone number.'}
      </p>
    );
  }
  return (
    <p className="px-3 py-3 text-sm text-muted-foreground">
      No recently used contacts here yet. Type a name, a company, a phone number or an e-mail address.
    </p>
  );
}

function EntryRow({
  id,
  entry,
  first,
  term,
  active,
  selected,
  onClick,
}: {
  id: string;
  entry: ContactPickerEntry;
  first: boolean;
  term: string;
  active: boolean;
  selected: boolean;
  onClick: () => void;
}) {
  const hint = entryHint(entry);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: chosen from the search box with ↑ ↓ and Enter — the combobox pattern; the focus never leaves the box.
    <div
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={active}
      aria-label={`${entry.label}${hint ? `, ${hint}` : ''}${selected ? ', picked now' : ''}`}
      // ⚠ A press must not take the focus from the box first: a popover would see it leave and close.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm',
        'hover:bg-accent hover:text-accent-foreground',
        active ? 'bg-accent text-accent-foreground' : null,
      )}
    >
      {/* The face once per person; their other entries line up under the name. */}
      {first ? <Avatar name={entry.contactName} /> : <span aria-hidden="true" className="size-8 shrink-0" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          {first ? (
            <span className="truncate font-medium">
              {highlightParts(entry.contactName, term).map((part, at) =>
                part.match ? (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the runs of one name, rebuilt whole on every render; nothing reorders them.
                  <mark key={at} className="rounded-sm bg-primary/15 text-foreground">
                    {part.text}
                  </mark>
                ) : (
                  // biome-ignore lint/suspicious/noArrayIndexKey: as above.
                  <span key={at}>{part.text}</span>
                ),
              )}
            </span>
          ) : null}
          <Chip tone={entry.companyName ? 'company' : 'personal'}>{entryChip(entry)}</Chip>
          {selected ? <span className="text-xs text-muted-foreground">(picked)</span> : null}
        </span>
        {entry.title ? <span className="truncate text-xs text-muted-foreground">{entry.title}</span> : null}
      </span>
      <span className="max-w-[45%] shrink-0 truncate text-xs tabular-nums text-muted-foreground">{hint ?? '—'}</span>
    </div>
  );
}

function AddRow({
  id,
  active,
  text,
  onClick,
  sheet,
}: {
  id: string;
  active: boolean;
  text: string;
  onClick: () => void;
  sheet: boolean;
}) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: an option of the listbox, chosen from the box like the rest.
    <div
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={active}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm font-medium text-primary',
        'hover:bg-accent',
        active ? 'bg-accent' : null,
        sheet ? null : 'mt-1 border-t border-border',
      )}
    >
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10">
        <UserPlus className="size-4" />
      </span>
      <span className="truncate">{text ? `Add “${text}” as a new contact` : 'Add a new contact'}</span>
    </div>
  );
}

/** The quick add: name, phone, e-mail, company — with possible duplicates as it is typed. */
function AddForm({
  label,
  initial,
  adding,
  onBack,
  onPick,
  sheet,
}: {
  label: string;
  initial: ContactPickerDraft;
  adding: ContactPickerAdding;
  onBack: () => void;
  onPick: (entry: ContactPickerEntry) => void;
  sheet: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [nameMissing, setNameMissing] = useState(false);
  const [duplicates, setDuplicates] = useState<readonly ContactPickerDuplicate[]>([]);
  const settled = useDebouncedValue(draft, 300);
  const ids = { name: useId(), phone: useId(), email: useId(), company: useId(), problem: useId() };
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  // Focus where typing goes on: the name, unless the search already gave it and the phone is next.
  useEffect(() => {
    (initial.name ? phoneRef : nameRef).current?.focus();
  }, [initial.name]);

  useEffect(() => {
    let cancelled = false;
    if (settled.name.trim() === '' && settled.phone.trim() === '' && settled.email.trim() === '') {
      setDuplicates([]);
      return;
    }
    adding
      .duplicates(settled)
      .then((found) => {
        if (!cancelled) setDuplicates(found);
      })
      // A hint, never a blocker: without it the form still adds.
      .catch(() => {
        if (!cancelled) setDuplicates([]);
      });
    return () => {
      cancelled = true;
    };
  }, [adding, settled]);

  const set = (field: keyof ContactPickerDraft) => (event: { target: { value: string } }) =>
    setDraft((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (draft.name.trim() === '') {
      setNameMissing(true);
      nameRef.current?.focus();
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      onPick(await adding.create(draft));
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : 'Could not add that contact.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'h-11 w-full rounded-md border border-input bg-background px-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-destructive';

  return (
    <form
      onSubmit={(event) => void submit(event)}
      // In a popover it scrolls within the popover's height (placed by `popoverPlacement`), never cut off.
      className={cn('flex flex-col gap-3', sheet ? 'px-1' : 'max-h-[inherit] overflow-y-auto overscroll-contain p-3')}
      noValidate
    >
      <p className="text-sm font-semibold">New contact</p>
      <Labelled
        id={ids.name}
        label="Name"
        note={nameMissing ? 'A contact needs a name.' : 'The only thing needed.'}
        error={nameMissing}
      >
        <input
          ref={nameRef}
          id={ids.name}
          aria-invalid={nameMissing}
          aria-describedby={`${ids.name}-note`}
          autoComplete="off"
          className={inputClass}
          value={draft.name}
          onChange={(event) => {
            setNameMissing(false);
            set('name')(event);
          }}
        />
      </Labelled>
      <div className="grid gap-3 sm:grid-cols-2">
        <Labelled id={ids.phone} label="Phone">
          <input
            ref={phoneRef}
            id={ids.phone}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            className={inputClass}
            value={draft.phone}
            onChange={set('phone')}
          />
        </Labelled>
        <Labelled id={ids.email} label="E-mail">
          <input
            id={ids.email}
            type="email"
            inputMode="email"
            autoComplete="off"
            className={inputClass}
            value={draft.email}
            onChange={set('email')}
          />
        </Labelled>
      </div>
      <Labelled id={ids.company} label="Company" note="Optional: they are added as somebody at this company.">
        <input
          id={ids.company}
          autoComplete="off"
          aria-describedby={`${ids.company}-note`}
          className={inputClass}
          value={draft.companyName}
          onChange={set('companyName')}
        />
      </Labelled>

      {duplicates.length > 0 ? (
        <section
          aria-label="Possible duplicates"
          className="flex flex-col gap-1.5 rounded-md border border-status-warning/40 bg-status-warning/10 p-2"
        >
          <p className="text-xs font-medium">Possible duplicates — is it one of these?</p>
          {duplicates.map((duplicate) => (
            <div key={duplicate.contactId} className="flex flex-col gap-0.5">
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{duplicate.name}</span> ·{' '}
                {duplicateReasonText(duplicate.reasons)}
              </p>
              {duplicate.entries.map((entry) => (
                <div key={entryKey(entry)} className="flex min-h-11 items-center gap-2 rounded px-1 text-sm">
                  <Chip tone={entry.companyName ? 'company' : 'personal'}>{entryChip(entry)}</Chip>
                  <span className="min-w-0 flex-1 truncate text-xs tabular-nums text-muted-foreground">
                    {entryHint(entry) ?? '—'}
                  </span>
                  <button
                    type="button"
                    className="h-9 shrink-0 rounded-md border border-input px-2.5 text-xs font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => onPick(entry)}
                  >
                    Use this one
                  </button>
                </div>
              ))}
            </div>
          ))}
          <p className="text-xs text-muted-foreground">A different person? Carry on and add them.</p>
        </section>
      ) : null}

      {problem ? (
        <p
          id={ids.problem}
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {problem} You can still pick an existing contact, or carry on without a {label.toLocaleLowerCase()}.
        </p>
      ) : null}

      <div className={cn('flex justify-end gap-2', sheet ? 'sticky bottom-0 bg-card py-2' : null)}>
        <button
          type="button"
          onClick={onBack}
          className="h-11 rounded-md px-3 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back to search
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-11 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {saving ? 'Adding…' : 'Add and pick'}
        </button>
      </div>
    </form>
  );
}

function Labelled({
  id,
  label,
  note,
  error = false,
  children,
}: {
  id: string;
  label: string;
  note?: string;
  error?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium">
        {label}
      </label>
      {children}
      {note ? (
        <p
          id={`${id}-note`}
          role={error ? 'alert' : undefined}
          className={cn('text-xs', error ? 'text-destructive' : 'text-muted-foreground')}
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
    >
      {contactInitials(name)}
    </span>
  );
}

function Chip({ children, tone = 'personal' }: { children: ReactNode; tone?: 'personal' | 'company' }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-[10rem] shrink-0 items-center truncate rounded-full border px-1.5 py-px text-[0.6875rem] font-medium leading-4',
        tone === 'company'
          ? 'border-primary/30 bg-primary/5 text-primary'
          : 'border-border bg-muted text-muted-foreground',
      )}
    >
      {children}
    </span>
  );
}
