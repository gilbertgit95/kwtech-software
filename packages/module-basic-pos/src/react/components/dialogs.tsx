'use client';

import { ContactPicker, type ContactPickerValue, cn, LIST_ITEM, LIST_KEYS } from '@kwtech/web-ui/react';
import { useEffect, useMemo, useState } from 'react';
import { isPosVariantAvailable } from '../../domain/availability.js';
import {
  heldReferenceKeys,
  matchReferenceOptions,
  posReferenceKey,
  snapToReferenceOption,
} from '../../domain/references.js';
import type {
  PosCustomerInput,
  PosDiscountInput,
  PosDiscountView,
  PosItemView,
  PosOrderSummaryView,
} from '../pos-client.js';
import { usePosContactPicker } from '../use-contact-picker.js';
import { useOptionList } from '../use-option-list.js';
import type { TillState } from '../use-till.js';
import { pickerValueOfOrder, posCustomerLine } from '../view/customer.js';
import { formatPercent, formatPeso, parsePercent, parsePeso, pesoInputValue } from '../view/money.js';
import type { PosRankMap } from '../view/popularity.js';
import { leftOf, type PosStockMap } from '../view/stock.js';
import { pickerVariants } from '../view/till.js';
import {
  buttonClass,
  Field,
  INPUT_CLASS,
  Modal,
  StockBadge,
  UNAVAILABLE_ROW_CLASS,
  UNAVAILABLE_TEXT_CLASS,
  UnavailableBadge,
} from './controls.js';

/**
 * The variants of one item, in order (D9). Picking one adds it. Sizes marked
 * not available (issue #37) are listed last, greyed out, and cannot be picked.
 */
export function VariantPicker({
  item,
  stock,
  ranks,
  onPick,
  onClose,
}: {
  item: PosItemView | null;
  /** How many are left of each, from the stock app; null shows no counts. */
  stock: PosStockMap | null;
  /** The store's "most ordered" ranking (issue #47): the sizes sold most first. */
  ranks: PosRankMap | null;
  onPick: (variantId: string) => void;
  onClose: () => void;
}) {
  const variants = item ? pickerVariants(item, ranks) : [];
  return (
    <Modal open={item !== null} title={item?.name ?? ''} onClose={onClose}>
      <ul className="flex flex-col gap-1" {...LIST_KEYS}>
        {variants.map((variant, index) => {
          const onSale = item ? isPosVariantAvailable(item, variant) : false;
          return (
            <li key={variant.id}>
              <button
                type="button"
                {...LIST_ITEM}
                // biome-ignore lint/a11y/noAutofocus: The first choice takes focus, so ↓ / Enter work at once (D20). Available ones come first.
                autoFocus={index === 0}
                disabled={!onSale}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  onSale ? null : UNAVAILABLE_ROW_CLASS,
                )}
                onClick={() => onPick(variant.id)}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className={onSale ? undefined : UNAVAILABLE_TEXT_CLASS}>{variant.name}</span>
                  {onSale ? <StockBadge left={item ? leftOf(stock, item.id, variant.id) : null} /> : null}
                </span>
                {/* The tag with the price, at the row's end, so the tags of several sizes line up. */}
                <span className="flex shrink-0 items-center gap-2">
                  {onSale ? null : <UnavailableBadge />}
                  <span className={cn('tabular-nums text-muted-foreground', onSale ? null : UNAVAILABLE_TEXT_CLASS)}>
                    {formatPeso(variant.price)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

/**
 * Who the order is for (D5, #252): somebody from the organization's CRM,
 * picked with the shared `ContactPicker` ("Mark (Personal)", "Mark (Company
 * A)", or added on the spot), or a walk-in — typed, or nobody at all.
 *
 * - Picking links the order and closes the dialog: back on the order at once.
 * - Choosing another of the entry's numbers ("Use:") changes the order's
 *   contact line and keeps the dialog open.
 * - ⚠ WALK-IN STAYS ONE TAP, and the CRM is never needed to sell: when it
 *   cannot be reached the picker says so, and the walk-in boxes still work.
 */
export function CustomerDialog({ open, state, onClose }: { open: boolean; state: TillState; onClose: () => void }) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [picked, setPicked] = useState<ContactPickerValue | null>(null);
  const { client, scope, order } = state;
  const picker = usePosContactPicker(client, scope, state.canSell);

  // Opening on an order: a walk-in's typed text in the boxes, or the linked entry in the picker.
  useEffect(() => {
    if (!open) return;
    const linked = order ? pickerValueOfOrder(order) : null;
    setPicked(linked);
    setName(linked ? '' : (order?.customerName ?? ''));
    setContact(linked ? '' : (order?.customerContact ?? ''));
    if (!linked) return;
    // The order is the newest linked one here, so its contact is in the recent list — with every number to choose from.
    let cancelled = false;
    picker
      .search('')
      .then((groups) => {
        const entry = groups
          .flatMap((group) => group.entries)
          .find((one) => one.contactId === linked.entry.contactId && one.companyId === linked.entry.companyId);
        if (!cancelled && entry) setPicked({ entry, detailId: linked.detailId });
      })
      // The order's own copy is enough to show; only "Use:" waits for the fuller entry.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, order, picker]);

  const set = (input: PosCustomerInput) =>
    state.act((current) => client.setCustomer(scope, current, input), { create: true });
  /** A walk-in: set, and back to the order. */
  const setAndClose = async (input: PosCustomerInput) => {
    if (await set(input)) onClose();
  };

  const onPick = async (value: ContactPickerValue | null) => {
    if (!value) {
      setPicked(null);
      await setAndClose({});
      return;
    }
    const sameEntry =
      picked !== null &&
      picked.entry.contactId === value.entry.contactId &&
      picked.entry.companyId === value.entry.companyId;
    setPicked(value);
    const done = await set({
      crmContactId: value.entry.contactId,
      crmCompanyId: value.entry.companyId,
      crmDetailId: value.detailId,
    });
    if (done && !sameEntry) onClose();
  };

  return (
    <Modal open={open} title="Customer" onClose={onClose}>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium">From the CRM</p>
        <ContactPicker
          label="Customer"
          value={picked}
          onChange={(value) => void onPick(value)}
          search={picker.search}
          adding={picker.adding}
          disabled={state.busy}
          placeholder="Search name, company, phone or e-mail"
        />
        <p className="text-xs text-muted-foreground">
          Everybody in the organization’s CRM, from every store. Their details are edited in the CRM app.
        </p>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-3">
        <p className="text-sm font-medium">Or a walk-in</p>
        <Field label="Name" hint="Optional. Kept on this order only, not in the CRM.">
          {(id, describedBy) => (
            <input
              id={id}
              aria-describedby={describedBy}
              className={INPUT_CLASS}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <Field label="Contact" hint="Phone or email. Needed to pay later or to owe change.">
          {(id, describedBy) => (
            <input
              id={id}
              aria-describedby={describedBy}
              className={INPUT_CLASS}
              value={contact}
              onChange={(event) => setContact(event.target.value)}
            />
          )}
        </Field>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass('ghost')} onClick={() => void setAndClose({})}>
            Walk-in, no name
          </button>
          <button
            type="button"
            className={buttonClass('primary')}
            disabled={name.trim() === '' && contact.trim() === ''}
            onClick={() => void setAndClose({ name: name || null, contact: contact || null })}
          >
            Use as typed
          </button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * A discount on a line or the whole order (D16): ₱ or %, with a reason. Only
 * offered to `pos:discount` — and the server checks again.
 */
export function DiscountDialog({
  open,
  title,
  current,
  onSave,
  onClose,
}: {
  open: boolean;
  title: string;
  current: PosDiscountView | null;
  onSave: (discount: PosDiscountInput | null) => Promise<void>;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<'amount' | 'percent'>('amount');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const currentKind = current?.kind === 'percent' ? 'percent' : 'amount';
    setKind(currentKind);
    setValue(current ? (currentKind === 'percent' ? String(current.value / 100) : pesoInputValue(current.value)) : '');
    setReason(current?.reason ?? '');
    setProblem(null);
  }, [open, current]);

  const save = async () => {
    const parsed = kind === 'percent' ? parsePercent(value) : parsePeso(value);
    if (parsed === null || parsed <= 0) {
      setProblem(kind === 'percent' ? 'Enter a percentage from 0.01 to 100.' : 'Enter an amount above ₱0.');
      return;
    }
    if (reason.trim() === '') {
      setProblem('Give a reason, such as “suki”.');
      return;
    }
    await onSave({ kind, value: parsed, reason });
  };

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <fieldset className="flex w-fit rounded-md border border-border p-0.5">
        <legend className="sr-only">Discount as</legend>
        {(['amount', 'percent'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={kind === option}
            className={buttonClass(kind === option ? 'primary' : 'ghost', 'sm')}
            onClick={() => setKind(option)}
          >
            {option === 'amount' ? '₱ amount' : '% percent'}
          </button>
        ))}
      </fieldset>
      <Field label={kind === 'amount' ? 'Amount off (₱)' : 'Percent off'} error={problem}>
        {(id, describedBy) => (
          <input
            id={id}
            inputMode="decimal"
            aria-invalid={problem !== null}
            aria-describedby={describedBy}
            className={INPUT_CLASS}
            value={value}
            // biome-ignore lint/a11y/noAutofocus: a dialog opens where the person will type or choose next (D20: focus always has a home).
            autoFocus
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void save();
            }}
          />
        )}
      </Field>
      <Field label="Reason">
        {(id) => (
          <input
            id={id}
            className={INPUT_CLASS}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void save();
            }}
          />
        )}
      </Field>
      <div className="flex justify-between gap-2">
        {current ? (
          <button type="button" className={buttonClass('ghost')} onClick={() => void onSave(null)}>
            Remove discount ({current.kind === 'percent' ? formatPercent(current.value) : formatPeso(current.value)})
          </button>
        ) : (
          <span />
        )}
        <button type="button" className={buttonClass('primary')} onClick={() => void save()}>
          Apply
        </button>
      </div>
    </Modal>
  );
}

/** One line of text asked for: a line note, a held order's label, a reason. */
export function TextDialog({
  open,
  title,
  label,
  hint,
  initial,
  required = false,
  confirmLabel,
  danger = false,
  onSave,
  onClose,
}: {
  open: boolean;
  title: string;
  label: string;
  hint?: string;
  initial: string;
  required?: boolean;
  confirmLabel: string;
  danger?: boolean;
  onSave: (text: string) => Promise<void>;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setText(initial);
      setProblem(null);
    }
  }, [open, initial]);
  const save = async () => {
    if (required && text.trim() === '') {
      setProblem('This is needed.');
      return;
    }
    await onSave(text);
  };
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <Field label={label} {...(hint ? { hint } : {})} error={problem}>
        {(id, describedBy) => (
          <input
            id={id}
            aria-invalid={problem !== null}
            aria-describedby={describedBy}
            className={INPUT_CLASS}
            value={text}
            // biome-ignore lint/a11y/noAutofocus: a dialog opens where the person will type or choose next (D20: focus always has a home).
            autoFocus
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void save();
            }}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass(danger ? 'danger' : 'primary')} onClick={() => void save()}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

interface ReferenceDialogProps {
  open: boolean;
  title: string;
  label: string;
  hint: string;
  /** The order's reference now, or empty. */
  initial: string;
  confirmLabel: string;
  /** The store's options, in its order. None: the plain text box, exactly as before options existed. */
  options: readonly string[];
  /** Orders on hold, for the "on hold" flag. */
  held: readonly PosOrderSummaryView[];
  /** The order on the till, never flagged against itself. */
  currentId: string | null;
  /** On a phone the options show first and the keyboard waits for a tap on the box. */
  phone: boolean;
  onSave: (reference: string) => Promise<void>;
  onClose: () => void;
}

/**
 * An order's reference, asked for by the Reference and Hold dialogs (issue
 * #30): the store's options to pick from, or anything typed. Picking one —
 * a click, a tap, or ↑ ↓ and Enter — saves it at once; that is the point of
 * an option. A store with no options gets `TextDialog`, unchanged.
 */
export function ReferenceDialog({ options, held, currentId, phone, ...text }: ReferenceDialogProps) {
  if (options.length === 0) return <TextDialog {...text} />;
  return <ReferenceOptionsDialog options={options} held={held} currentId={currentId} phone={phone} {...text} />;
}

function ReferenceOptionsDialog({
  open,
  title,
  label,
  hint,
  initial,
  confirmLabel,
  options,
  held,
  currentId,
  phone,
  onSave,
  onClose,
}: ReferenceDialogProps) {
  const [text, setText] = useState(initial);
  /**
   * Whether anything was typed since the dialog opened. Until then every
   * option shows: a dialog opened on "Table 3" must still offer Table 4, not
   * only what the old reference matches.
   */
  const [edited, setEdited] = useState(false);
  const shown = edited ? matchReferenceOptions(options, text) : options;
  const heldKeys = useMemo(() => heldReferenceKeys(held, currentId), [held, currentId]);
  const currentKey = posReferenceKey(initial);
  // The list is open from the start: the options are the quick way, and there is nothing below it to cover.
  const list = useOptionList({
    count: shown.length,
    initiallyOpen: true,
    onChoose: (index) => {
      const option = shown[index];
      if (option !== undefined) void onSave(option);
    },
  });
  const { listId, listOpen, active, show } = list;

  useEffect(() => {
    if (!open) return;
    setText(initial);
    setEdited(false);
    show(true);
  }, [open, initial, show]);

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <Field label={label} hint={hint}>
        {(id, describedBy) => (
          <div className="flex flex-col gap-1.5">
            <input
              id={id}
              {...list.comboboxProps}
              aria-describedby={describedBy}
              className={INPUT_CLASS}
              value={text}
              // ⚠ NOT on a phone: the keyboard would come up over the options, the one-tap way in. A tap on the box brings it.
              // biome-ignore lint/a11y/noAutofocus: a dialog opens where the person will type or choose next (D20: focus always has a home).
              autoFocus={!phone}
              onChange={(event) => {
                setText(event.target.value);
                setEdited(true);
                show(true);
              }}
              onKeyDown={(event) => {
                if (list.onKeyDown(event)) return;
                // Typed text that IS an option, but for case or spacing, is saved in the option's spelling.
                if (event.key === 'Enter') void onSave(snapToReferenceOption(options, text));
              }}
            />
            {listOpen ? (
              <div className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
                {/* Says what the tiles are for: one tap gives the order that reference, with nothing more to press. */}
                <p aria-hidden="true" className="text-xs font-medium text-muted-foreground">
                  Quick select
                </p>
                <div
                  id={listId}
                  role="listbox"
                  aria-label="Quick select a reference"
                  // ⚠ A GRID of equal tiles, on every screen (the operator, 2026-10-29): each reference one big
                  // target, more of them in sight at once than a list of rows shows — above a phone's keyboard
                  // too — and "Table 1" … "Table 12" line up like the tables. As many columns as fit at 7rem, so
                  // a phone gets two or three and the full till's dialog four. ↑ ↓ from the box step through
                  // them in the store's order, row by row.
                  aria-orientation="horizontal"
                  className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2 p-0.5"
                >
                  {shown.map((option, index) => {
                    const onHold = heldKeys.has(posReferenceKey(option));
                    const onThisOrder = posReferenceKey(option) === currentKey;
                    return (
                      // biome-ignore lint/a11y/useKeyWithClickEvents: the options are chosen from the box, with ↑ ↓ and Enter — the combobox pattern; focus never leaves it.
                      <div
                        key={option}
                        id={list.optionId(index)}
                        role="option"
                        // Focusable by script only: the box keeps the focus while choosing.
                        tabIndex={-1}
                        aria-selected={index === active}
                        className={cn(
                          'relative flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-center text-sm font-medium transition-colors active:bg-accent',
                          // A thumb's target on the phone; a little tighter for a mouse.
                          phone ? 'min-h-14' : 'min-h-12',
                          onThisOrder
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card hover:bg-accent hover:text-accent-foreground',
                          index === active && 'ring-2 ring-ring ring-offset-1 ring-offset-card',
                        )}
                        // ⚠ A press must not take the focus from the box first: the cursor would jump, and a phone's keyboard close and reopen.
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => void onSave(option)}
                      >
                        <span className="line-clamp-2 max-w-full break-words">{option}</span>
                        {onHold ? (
                          // A hint, never a lock (issue #30): a table whose order was never closed stays pickable.
                          <span className="shrink-0 rounded-full bg-status-warning px-1.5 py-0.5 text-[0.65rem] font-semibold leading-none text-status-warning-foreground">
                            On hold
                          </span>
                        ) : null}
                        {/* The fill says it to the eye; this says it to a screen reader. */}
                        {onThisOrder ? <span className="sr-only">(on this order)</span> : null}
                      </div>
                    );
                  })}
                </div>
                {shown.length === 0 ? (
                  <p role="status" className="py-1.5 text-sm text-muted-foreground">
                    No option matches. What you typed is saved as it is.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className={buttonClass('primary')}
          onClick={() => void onSave(snapToReferenceOption(options, text))}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/** Held orders (D8), oldest first: who, what, how much, how long. Resuming puts one on the till. */
export function PendingDialog({
  open,
  pending,
  currentId,
  onResume,
  onClose,
}: {
  open: boolean;
  pending: readonly PosOrderSummaryView[];
  currentId: string | null;
  onResume: (orderId: string) => void;
  onClose: () => void;
}) {
  // ⚠ The first one that CAN be resumed: a disabled button takes no focus, and with
  // the order on the till listed first the arrows had nowhere to start from.
  const firstResumable = pending.findIndex((row) => row.id !== currentId);
  return (
    <Modal open={open} title="Pending orders" onClose={onClose} wide>
      {pending.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing is on hold.</p>
      ) : (
        <ul className="flex flex-col gap-1" {...LIST_KEYS}>
          {pending.map((row, index) => (
            <li key={row.id}>
              <button
                type="button"
                {...LIST_ITEM}
                // biome-ignore lint/a11y/noAutofocus: a dialog opens where the person will type or choose next (D20: focus always has a home).
                autoFocus={index === firstResumable}
                disabled={row.id === currentId}
                className="flex w-full items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onResume(row.id)}
              >
                <span className="min-w-0 truncate">
                  <span className="font-medium">{row.label ?? posCustomerLine(row) ?? 'Walk-in'}</span>
                  <span className="text-muted-foreground">
                    {' '}
                    · {row.itemCount} {row.itemCount === 1 ? 'item' : 'items'} · {sinceText(row.createdAt)}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">
                  {row.id === currentId ? 'On the till' : formatPeso(row.total)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

/** "5 min ago", "2 h ago", "3 d ago": how long an order has waited. */
export function sinceText(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}
