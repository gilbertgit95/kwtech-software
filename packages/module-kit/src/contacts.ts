/**
 * PEOPLE FROM THE ORGANIZATION'S CRM, AS EVERY OTHER APP SEES THEM (#250).
 *
 * The point of sale picks its customers here, the books their investors and
 * borrowers, booking its customers, stock its suppliers. Each of those apps
 * declares its OWN port token typed with `ContactDirectory`, and the app binds
 * every one of them to the CRM through one adapter
 * (`apps/web-server/src/crm/contact-directory.ts`). No app imports the CRM,
 * and the CRM imports none of them.
 *
 * Here because a second consumer exists (the books, #253, after the POS,
 * #252): the shapes were copied once, and a third copy drifts.
 *
 * Framework-free: shapes and pure decisions only.
 */

/** One way a contact can be reached, with its id so a record holds the exact number picked. */
export interface ContactDetail {
  id: string;
  /** The CRM's kind: mobile, telephone, email, address, facebook, messenger, instagram, whatsapp, viber, telegram, website. */
  kind: string;
  value: string;
  label: string;
  primary: boolean;
}

/** One way to pick a contact: "Mark (Personal)", or "Mark (Company A)" with `companyId`. */
export interface ContactEntry {
  contactId: string;
  contactName: string;
  companyId: string | null;
  companyName: string | null;
  /** Their title at the company, or empty. */
  title: string;
  /** "Mark (Personal)", "Mark (Company A)". */
  label: string;
  /** What tells two entries apart in a list. */
  phone: string | null;
  email: string | null;
  /** The entry's own details — a company entry's, else the personal ones. */
  details: readonly ContactDetail[];
}

/** One contact and every way to pick them. */
export interface ContactGroup {
  contactId: string;
  name: string;
  entries: readonly ContactEntry[];
}

/** A possible duplicate of a quick add: never a blocker, always a hint. */
export interface ContactDuplicate extends ContactGroup {
  /** `same_name`, `similar_name`, `same_phone`, `same_email`, `same_detail`. */
  reasons: readonly string[];
}

/** What a linked record points at. */
export interface ContactRef {
  contactId: string;
  companyId: string | null;
  detailId: string | null;
}

/** What a reference reads as TODAY. Archived records still answer, marked: a linked id always resolves. */
export interface ContactCurrent extends ContactRef {
  contactName: string;
  contactArchived: boolean;
  companyName: string | null;
  /** The company, or the person's link to it, was archived since. */
  companyArchived: boolean;
  /** The picked detail, else the entry's own contact line; null when it has none. */
  contact: string | null;
}

/** A quick add from a picker. Only the name is needed. */
export interface ContactDraft {
  name: string;
  phone?: string | null | undefined;
  email?: string | null | undefined;
  /** "Mark (Company A)": an existing company by name, or a new one. Blank: personal. */
  companyName?: string | null | undefined;
}

/**
 * The organization's CRM, as another app needs it. Every call names the
 * organization of the workspace that app's guard checked; `add` also names
 * the workspace, for the caps of its plan. Refusals (the cap, the throttle, a
 * bad phone) are thrown as errors whose message is the sentence to show.
 *
 * An app's token typed with this, UNBOUND, means no CRM: the app keeps
 * working with typed text, and says why it cannot pick.
 */
export interface ContactDirectory {
  search(organizationId: string, term: string): Promise<readonly ContactGroup[]>;
  /** These contacts, in the order given — a picker's "recently used". Archived ones are left out. */
  groups(organizationId: string, contactIds: readonly string[]): Promise<readonly ContactGroup[]>;
  /** The one entry, if it can still be picked: contact, company and link live. */
  entry(organizationId: string, contactId: string, companyId: string | null): Promise<ContactEntry | null>;
  /** Today's values, in ONE call whatever the number of references. */
  current(organizationId: string, refs: readonly ContactRef[]): Promise<readonly ContactCurrent[]>;
  duplicates(organizationId: string, draft: ContactDraft): Promise<readonly ContactDuplicate[]>;
  add(
    scope: { organizationId: string; workspaceId: string },
    actorId: string,
    draft: ContactDraft,
  ): Promise<ContactEntry>;
}

/**
 * The kinds a record's ONE contact line may come from, in the order a person
 * reaches for them: a phone, an e-mail, then a messaging account. Never an
 * address — nobody pays later "at 12 Rizal St.".
 */
export const CONTACT_LINE_KINDS: readonly string[] = [
  'mobile',
  'telephone',
  'email',
  'messenger',
  'facebook',
  'viber',
  'whatsapp',
  'telegram',
  'instagram',
];

/**
 * The detail a record uses: the one picked when it is still among the
 * entry's, else the entry's primary contact line, else none.
 */
export function chosenContactDetail<T extends Pick<ContactDetail, 'id' | 'kind' | 'primary'>>(
  details: readonly T[],
  detailId: string | null,
): T | null {
  const usable = details.filter((detail) => CONTACT_LINE_KINDS.includes(detail.kind));
  const picked = detailId ? usable.find((detail) => detail.id === detailId) : undefined;
  if (picked) return picked;
  for (const kind of CONTACT_LINE_KINDS) {
    const ofKind = usable.filter((detail) => detail.kind === kind);
    const chosen = ofKind.find((detail) => detail.primary) ?? ofKind[0];
    if (chosen) return chosen;
  }
  return null;
}

/** One key per reference, so a batch lookup's answers are found again. */
export function contactRefKey(ref: ContactRef): string {
  return `${ref.contactId}\u0000${ref.companyId ?? ''}\u0000${ref.detailId ?? ''}`;
}

/** How many recently used contacts a picker offers before anything is typed. */
export const RECENT_CONTACTS_MAX = 8;

/** Distinct contacts in the order given — newest record first — skipping unlinked ones, at most `max`. */
export function recentContactIds(contactIds: readonly (string | null)[], max = RECENT_CONTACTS_MAX): string[] {
  const seen: string[] = [];
  for (const id of contactIds) {
    if (!id || seen.includes(id)) continue;
    seen.push(id);
    if (seen.length >= max) break;
  }
  return seen;
}

/** What a linked record stores: the references, and the values AT THE TIME. */
export interface ContactLink {
  contactId: string;
  companyId: string | null;
  detailId: string | null;
  name: string;
  companyName: string | null;
  contact: string | null;
  /** The kind of `contact` (mobile, email, …), for a record that keeps a phone and an e-mail apart. */
  contactKind: string | null;
}

/** The link a record stores for this entry and the number picked (a stray one falls back to the primary). */
export function contactLinkOf(entry: ContactEntry, detailId: string | null): ContactLink {
  const detail = chosenContactDetail(entry.details, detailId);
  return {
    contactId: entry.contactId,
    companyId: entry.companyId,
    detailId: detail?.id ?? null,
    name: entry.contactName,
    companyName: entry.companyName,
    contact: detail?.value ?? null,
    contactKind: detail?.kind ?? null,
  };
}

/**
 * Today's values for a page of records. `available` false: the CRM could not
 * be asked — every linked record shows its values at the time, saying so.
 */
export interface ContactLookup {
  available: boolean;
  get(ref: ContactRef): ContactCurrent | null;
}

export const CONTACT_LOOKUP_UNAVAILABLE: ContactLookup = { available: false, get: () => null };
export const CONTACT_LOOKUP_EMPTY: ContactLookup = { available: true, get: () => null };

/** A lookup over what the directory answered. */
export function contactLookupOf(found: readonly ContactCurrent[]): ContactLookup {
  const byKey = new Map(found.map((row) => [contactRefKey(row), row]));
  return { available: true, get: (ref) => byKey.get(contactRefKey(ref)) ?? null };
}

/** What a linked record's person reads as today, as a screen receives it. */
export interface ContactNow {
  name: string;
  companyName: string | null;
  contact: string | null;
  /** The contact, their company or the link was archived since. */
  archived: boolean;
}

/** Today's values for one reference, as a screen receives them: `now` null and `unavailable` true when the CRM could not say. */
export function contactNowOf(
  ref: ContactRef | null,
  lookup: ContactLookup,
): { now: ContactNow | null; unavailable: boolean } {
  if (!ref) return { now: null, unavailable: false };
  const current = lookup.get(ref);
  if (!current) return { now: null, unavailable: true };
  return {
    now: {
      name: current.contactName,
      companyName: current.companyName,
      contact: current.contact,
      archived: current.contactArchived || current.companyArchived,
    },
    unavailable: false,
  };
}

/** How a record's person is shown: today's values, and the ones at the time beside them when they differ. */
export interface ContactShown {
  name: string | null;
  company: string | null;
  contact: string | null;
  /** From the CRM (true), or typed text (false). */
  linked: boolean;
  /** "was Mark Santos at the time" when the values at the time differ; null otherwise. */
  atTheTime: string | null;
  /** Why today's values are missing or odd; null when all is well. */
  note: string | null;
}

/** The CRM could not be asked: what a screen says beside the values at the time. */
export const CONTACT_UNAVAILABLE_NOTE = 'current name unavailable';
/** The contact, company or link was archived in the CRM since. */
export const CONTACT_ARCHIVED_NOTE = 'archived in the CRM';

/**
 * HOW A LINKED PERSON IS SHOWN, everywhere (#250, "Live AND historical"):
 * today's values; "was … at the time" beside them when they differ; the
 * values at the time, saying so, when the CRM cannot be asked; typed text as
 * typed when nothing is linked.
 */
export function contactShown(input: {
  linked: boolean;
  atTime: { name: string | null; company: string | null; contact: string | null };
  now: ContactNow | null;
}): ContactShown {
  const { atTime, now } = input;
  if (!input.linked) return { ...atTime, linked: false, atTheTime: null, note: null };
  if (!now) return { ...atTime, linked: true, atTheTime: null, note: CONTACT_UNAVAILABLE_NOTE };
  return {
    name: now.name,
    company: now.companyName,
    contact: now.contact,
    linked: true,
    atTheTime: atTheTimeText(atTime, now),
    note: now.archived ? CONTACT_ARCHIVED_NOTE : null,
  };
}

/** "Mark", or "Mark (Company A)". */
export function contactLabel(name: string | null, company: string | null): string {
  if (!name) return company ?? '';
  return company ? `${name} (${company})` : name;
}

/** "was Mark Santos (Company A) at the time, 0917 123 4567" — only what changed, or null. */
function atTheTimeText(
  atTime: { name: string | null; company: string | null; contact: string | null },
  now: ContactNow,
): string | null {
  const nameChanged = atTime.name !== null && atTime.name !== now.name;
  const companyChanged = atTime.company !== null && atTime.company !== now.companyName;
  const contactChanged = atTime.contact !== null && atTime.contact !== now.contact;
  if (!nameChanged && !companyChanged && !contactChanged) return null;
  const who = nameChanged || companyChanged ? contactLabel(atTime.name, atTime.company) : null;
  const parts = [who, contactChanged ? atTime.contact : null].filter((part): part is string => Boolean(part));
  return `was ${parts.join(', ')} at the time`;
}

/**
 * WHAT EVERY APP'S PICKER SERVICE DOES, written once (#254, the third app):
 * search with the app's own recently used people, duplicates, the quick add,
 * the link a record stores, and today's values for a page. An app's Nest
 * service keeps its injection and its own refusal class, and hands both in.
 *
 * ⚠ THE CRM IS NEVER NEEDED TO READ. `lookup` never throws: a CRM that cannot
 * answer makes a page show the values at the time. Every other call refuses
 * with the app's `crm_unavailable` when the directory is unbound or failing,
 * and `link` with `contact_archived` when the entry can no longer be picked.
 */
export interface ContactPicking {
  /** Live contacts matching the term; blank, the ids `recent` gives, newest first. */
  search(
    organizationId: string,
    term: string,
    recent: () => Promise<readonly (string | null)[]>,
  ): Promise<readonly ContactGroup[]>;
  duplicates(organizationId: string, draft: ContactDraft): Promise<readonly ContactDuplicate[]>;
  add(
    scope: { organizationId: string; workspaceId: string },
    actorId: string,
    draft: ContactDraft,
  ): Promise<ContactEntry>;
  link(organizationId: string, pick: ContactRef): Promise<ContactLink>;
  lookup(organizationId: string, refs: readonly (ContactRef | null)[]): Promise<ContactLookup>;
}

export function createContactPicking(
  directory: ContactDirectory | undefined,
  hooks: {
    /** The app's own refusal, as its screens show it. */
    refuse: (reason: 'crm_unavailable' | 'contact_archived') => Error;
    /** Logged, never shown: counts and causes, never names. */
    warn: (message: string) => void;
  },
): ContactPicking {
  const crm = (): ContactDirectory => {
    if (!directory) throw hooks.refuse('crm_unavailable');
    return directory;
  };
  const ask = async <T>(read: () => Promise<T>): Promise<T> => {
    try {
      return await read();
    } catch (error) {
      hooks.warn(`The CRM could not be read: ${(error as Error).message}`);
      throw hooks.refuse('crm_unavailable');
    }
  };
  return {
    async search(organizationId, term, recent) {
      const found = crm();
      if (term.trim() !== '') return ask(() => found.search(organizationId, term));
      const ids = recentContactIds(await recent());
      if (ids.length === 0) return [];
      return ask(() => found.groups(organizationId, ids));
    },
    async duplicates(organizationId, draft) {
      const found = crm();
      if (draft.name.trim() === '' && !draft.phone?.trim() && !draft.email?.trim()) return [];
      return ask(() => found.duplicates(organizationId, draft));
    },
    // The CRM's own refusals (the plan's cap, the throttle, a bad phone) pass through with their sentence.
    async add(scope, actorId, draft) {
      return crm().add(scope, actorId, draft);
    },
    async link(organizationId, pick) {
      const found = crm();
      const entry = await ask(() => found.entry(organizationId, pick.contactId, pick.companyId));
      if (!entry) throw hooks.refuse('contact_archived');
      return contactLinkOf(entry, pick.detailId);
    },
    async lookup(organizationId, refs) {
      const wanted = refs.filter((ref): ref is ContactRef => ref !== null);
      if (wanted.length === 0) return CONTACT_LOOKUP_EMPTY;
      if (!directory) return CONTACT_LOOKUP_UNAVAILABLE;
      try {
        const unique = [...new Map(wanted.map((ref) => [contactRefKey(ref), ref])).values()];
        return contactLookupOf(await directory.current(organizationId, unique));
      } catch (error) {
        hooks.warn(`The CRM could not say who records are about: ${(error as Error).message}`);
        return CONTACT_LOOKUP_UNAVAILABLE;
      }
    },
  };
}

/**
 * Whether text is shaped like an e-mail address: something, ONE `@`, a domain
 * with a dot inside it (not at either end), and no white space. Only the
 * shape — the one test of an address is sending to it.
 *
 * ⚠ BY HAND, NOT A REGEX: `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` backtracks
 * polynomially on input like "!@!.!.!.…" (CodeQL js/polynomial-redos), and
 * these values are typed by anybody adding a contact or asking for a booking.
 * The CRM and booking both check with this, so they agree what an address is.
 */
export function isEmailShaped(text: string): boolean {
  if (text === '' || /\s/u.test(text)) return false;
  const at = text.indexOf('@');
  if (at <= 0 || at !== text.lastIndexOf('@')) return false;
  const domain = text.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  return dot > 0 && dot < domain.length - 1;
}

/**
 * ONE APP'S PART OF A CRM MERGE (#256): move every link this app holds from
 * one contact to another, in every workspace of the organization. The values
 * at the time on each record are left exactly as they are.
 *
 * Each app that links people implements one (`app` names it: `pos`, `books`,
 * `booking`, `stock`), and the CRM's merge asks them in turn, marking each
 * done — so it must be SAFE TO RUN AGAIN: a second call finds nothing left to
 * move. Answers how many rows it moved. A row it may not move (one investor
 * per contact) stays on the merged contact, which still reads as the kept one.
 */
export interface ContactRelinker {
  readonly app: string;
  relink(organizationId: string, fromContactId: string, toContactId: string): Promise<number>;
}
