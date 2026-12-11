# @kwtech/module-crm

The organization's **contacts and companies**, run as a **sub-app** on a
workspace's Apps page (#250, stage #251). A contact can be **personal**, a
**member of one or more companies**, or both, and each of those has its own
**phones, telephones, e-mails, addresses and messaging accounts**
(Facebook, Messenger, Instagram, WhatsApp, Viber, Telegram). Every field is
optional except a name.

**The records belong to the ORGANIZATION, not a workspace** (PLAN §13,
2026-12-01): the same contact is found from every workspace of it. Access
still goes through the workspace: the keys are workspace level and the guard
checks them in the workspace in the request.

The other apps (point of sale, books, booking, stock) will pick people from
here — "Mark (Personal)", "Mark (Company A)" — in #252 to #255. The CRM itself
shows nothing of theirs: no orders, loans or bookings.

## In a Next.js app

```ts
// apps/web-app/src/modules.ts
import { crmWebModule } from '@kwtech/module-crm/react';
const FEATURE_MODULES = [..., crmWebModule()];

// apps/web-app/src/mobile-modules.ts
import { crmMobileModule } from '@kwtech/module-crm/mobile';
```

One sub-app (key `crm`, "CRM", icon `contact`, order 25), no routes, nothing in
the drawer. Three tabs over one search box: **Company contacts**, **Contacts**,
**Companies**. Laid out by its BOX (`@container`): wide, the list and the open
record side by side; narrow, one at a time with "Back to the list". It never
navigates.

On a phone, `crmMobileModule()` offers one screen, **CRM** (order 40, after the
three pinned to Home), with the three lists as the frame's section chips. Forms
keep their Add button pinned to the bottom; phone fields open the number pad.

The user manual's chapter is `CRM_MANUAL`, from `@kwtech/module-crm/manual`
(`src/manual/`, one file per section, #311).

## In a NestJS app

```ts
crmServerModule({
  prismaProvider, prismaWriteProvider,       // CRM_PRISMA, CRM_PRISMA_WRITE
  limitCheckerProvider,                      // CRM_LIMIT_CHECKER
  peopleDirectoryProvider,                   // CRM_PEOPLE_DIRECTORY
  pubsubProvider,                            // CRM_PUBSUB
  changeListenerProvider,                    // CRM_CHANGE_LISTENER
  relinkersProvider,                         // CRM_RELINKERS
  memberDirectoryProvider,                   // CRM_MEMBER_DIRECTORY (#284)
  notifierProvider,                          // CRM_NOTIFIER (#284)
  resolveActorId,
})
```

| Port | Unbound means |
|---|---|
| `CRM_LIMIT_CHECKER` | the declared default caps (200 contacts, 50 companies), never unlimited |
| `CRM_PEOPLE_DIRECTORY` | the change log says "A member" instead of a name |
| `CRM_PUBSUB` | not live: other people's changes show on reload |
| `CRM_CHANGE_LISTENER` | the other apps show a rename on their next read, not at once |
| `CRM_RELINKERS` | a merge does only the CRM's part; the apps' records keep naming the merged contact, which still reads as the kept one |
| `CRM_MEMBER_DIRECTORY` | ⚠ nobody can be linked to an account (`members_unavailable`), and every existing link reads `unknown` — which every app treats as not linked |
| `CRM_NOTIFIER` | a member is not told their account was linked; the change log still says so |

### Other apps pick contacts through `CrmDirectoryService` (#252)

The module exports `CrmDirectoryService`: what the point of sale (and the
books, booking and stock after it) see of the CRM. Each of those apps declares
**its own** port with these shapes copied structurally (the POS's is
`POS_CONTACT_DIRECTORY`), and the app's adapter maps one onto the other
(`apps/web-server/src/crm/contact-directory.ts`). They never import this
package; their resolvers are guarded by **their own** keys, so a cashier picks
a customer with `pos:sell`, never a CRM key.

| Method | Answers |
|---|---|
| `search(org, term)` | live contacts by name, company, phone or e-mail, each as a group of pick entries with their details |
| `groups(org, ids)` | these contacts, in the order given (a picker's "recently used") |
| `entry(org, { contactId, companyId })` | the one entry, if it can still be picked (contact, company and link live) |
| `current(org, refs)` | what each reference reads as TODAY, in one batch; archived ones still answer, marked |
| `duplicates(org, draft)` | possible duplicates of a quick add, live ones only, laid out like search results |
| `add(scope, actor, draft)` | a new contact (at a company by name, existing or new), under the plan's caps and the throttle |

⚠ Reads take the **organization alone**: CRM rows carry no workspace. Only
`add` takes the workspace, for the caps of its plan. `crmChosenDetail` and
`crmEntryDetails` (root) decide which number an entry and a linked record use.

The CRM's module is **hoisted** in `app.module.ts` (`CRM_SERVER_MODULE`) and
imported by the apps that read it. The CRM cannot import them back (a cycle),
so `CRM_CHANGE_LISTENER` finds their publishers late (`crm/change-listener.ts`)
and relays each change as their own event — the POS's `customers`, for the
whole organization.

## Realtime

`crmEvents` (bound to `crm:use`) sends `sync` first, then `changed` with the
subject, its id, and the contact and company it concerns. **Ids only**, never
names or numbers. It reaches every workspace of the organization, never another
organization (`crmEventReaches`). Screens re-read on each event.

## Vocabulary

- **Contact**: a person. **Company**: a business. Names are not unique.
- **Company contact**: a contact AT a company, with an optional title (set when
  linking, from either page, and changed in place on both). Unlinking archives
  it; linking the same pair again brings it back with its details.
- **Country** (#268): a contact's or company's, as its ISO 3166 code (`PH`), with
  names from ONE list in code (`CRM_COUNTRIES`, `domain/countries.ts`) — never
  free text, never a table. Optional. Records from before #268 were given `PH`
  by the migration; a new one starts as Philippines (a person added at a
  company, as the company's) and can be changed or cleared. Chosen with a
  search select: "jap", "JP" and "Japan" find Japan.
- **Nickname** and **birthday** (#268), a contact's: the nickname is searched as
  the name is ("gigi" finds Virginia, in the CRM and in every app's picker); the
  birthday is `YYYY-MM-DD`, or `--MM-DD` with no year.
- **Org number** and **TIN** (#268), a company's: as typed, with a key of their
  letters and digits for the duplicate hints and search (`123-456-789` =
  `123456789`).
- **Detail**: one phone, e-mail, address, account or website, belonging to exactly one
  owner (contact, company contact, or company) — the `crm_detail_one_owner`
  CHECK. One **primary** per kind per owner.
- **Pick entry**: one way to choose a contact elsewhere: personal, or at each
  company (`crmPickEntries`). A company entry with no phone of its own falls back
  to the personal one.
- **Possible duplicates**: the same or a similar name, or a shared phone or
  e-mail; for a company also the same org number or TIN, first of all. A hint
  shown while adding and when viewing; never a block. ⚠ **A company in another
  country is another company** (#268): the same name or number in two different
  countries is not offered; when either has no country, it is.

## The domain entry point

`@kwtech/module-crm` is framework-free: `prepareCrmName`, `prepareCrmDetail`,
`crmPhoneKey` (Philippine numbers folded: `+63 917…` = `0917…`),
`planPrimary`, `crmPickEntries`, `crmChosenDetail`, `crmEntryDetails`, `crmNameLikeness`, `rankCrmDuplicates`,
`crmNameHistory`, the refusal sentences, `CRM_OPERATIONS`; and for #268
`CRM_COUNTRIES`, `searchCrmCountries`, `crmCountryName`, `prepareCrmCountry`,
`prepareCrmNickname`, `prepareCrmBirthday`, `prepareCrmCompanyNumber`,
`crmBirthdayText`.

In an edit (`updateCrmContact`, `updateCrmCompany`) a #268 field left out or
null is unchanged, and an EMPTY string clears it.

## Merging duplicates (#256)

`crm:manage` merges a possible duplicate into the contact on screen
(`mergeCrmContacts`, `CrmMergeService`):

1. **The CRM's part, in one transaction with the merge's row** (`CrmMerge`):
   the merged contact's details move to the kept one (an identical phone or
   e-mail is archived rather than kept twice), its company links move too —
   into the kept one's own link to that company when there is one — its note
   is added to the kept note, its country, nickname and birthday fill those the
   kept one lacks (never overwriting, #268), and it is archived with
   `mergedIntoId`. Both
   contacts log a `merged` change.
2. **Each app in turn** (`CRM_RELINKERS`, module-kit's `ContactRelinker`: the
   POS, the books, booking, stock) moves its links from the merged contact to
   the kept one, and is marked done (`CrmMergeStep`). Values at the time on
   their records are never touched.
3. **Complete** once every app is done.

⚠ **Safe to run again.** Asked for the same pair, step 1 is already there and
the done apps are skipped, so a merge that stopped part-way is finished by
asking again — the contact page offers "Finish merging"
(`crmUnfinishedMerges`). Until then nothing reads wrong: `current()` follows
`mergedIntoId`, so a reference to the merged contact reads as the kept one.
A merge cannot be undone.

The books keep one investor per contact and company: an investor whose
workspace already has the kept contact as the same investor stays on the
merged one (still read as the kept one); see PLAN §12.

## A contact linked to an account (#284)

The ONE link between a person in the CRM and an app account, for every app
(#283: payroll shows a linked member their own payslips). No app keeps a
`userId` link of its own.

- **`CrmContact.userId`**, a bare user id, unique both ways in an organization
  (`@@unique([organizationId, userId])`).
- **Set only with `crm:link_members`** (organization level, privileged; the
  owner and admins): `linkCrmContactMember`, `unlinkCrmContactMember`, and the
  picker's `crmLinkableMembers`. Refused (`checkCrmMemberLink`): a merged or
  archived contact, a contact with another account (unlink first), an account
  that is not a current member, a member already linked elsewhere (the
  refusal names that contact), and anything while the membership port is
  unbound.
- **Membership is asked on every read.** A member who leaves keeps the link
  (`state: former_member`, "No longer a member"), and it does nothing:
  `CrmDirectoryService.linkedMembers` and `contactForMember` leave them out, as
  they do every link while the port is unbound (`unknown`).
- **Logged and told:** a `member` change (ids, never names), and a notification
  to the member (`CRM_NOTIFIER`), after the commit; a failed notice never fails
  the link.
- **Merges:** two contacts linked to different accounts are refused
  (`merge_linked_members`); a single link moves to the kept contact.
- **The contact's page** shows "Linked account" to every `crm:use` holder;
  only `crm:link_members` sees Link account and Unlink.

For other apps, `CrmDirectoryService` adds:

| Method | Answers |
|---|---|
| `linkedMembers(org, contactIds)` | the CURRENT member each contact is linked to (a merged one answers with its kept contact's), keyed by the id as asked |
| `contactForMember(org, userId)` | the contact a current member is, or null |

## Rules

- **Nothing is deleted or erased.** Archive and restore. Erasure on request is
  PLAN §12.153.
- **Every change is logged** in `crm_change`, in the same transaction: the name
  history on each page, the full log for `crm:manage`.
- **Edits name the version they were made from**; a stale one is refused with
  `CRM_CONFLICT_MESSAGE` and the screen offers Reload.
- **Adding is throttled**: 30 contacts and companies a minute per person.

## What it declares

| Key | Level | Who (seeded) | Allows |
|---|---|---|---|
| `crm:use` | workspace | every workspace role | open, list, search, view; add contacts, companies, details; link a contact to a company |
| `crm:manage` (privileged) | workspace | workspace admin, supervisor | edit, archive and restore; the change log |
| `crm:link_members` (privileged) | **organization** | organization owner, admin | link a contact to an organization member, and unlink (#284) |

| Limit | Counted over | Default | Plans |
|---|---|---|---|
| `crm:contacts` | organization, archived included | 200 | Free 200 · Basic 2,000 · Pro 20,000 · Enterprise 200,000 |
| `crm:companies` | organization, archived included | 50 | Free 50 · Basic 500 · Pro 5,000 · Enterprise 50,000 |

Role presets: `crm-user` (`crm:use`), `crm-manager` (both). The CRM is in every
plan. Tables: `crm_contact`, `crm_company`, `crm_company_contact`,
`crm_detail`, `crm_change` — all scrubbed from the dev snapshot.
