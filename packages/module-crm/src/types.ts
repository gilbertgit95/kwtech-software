/**
 * Shapes shared by the server half and the web half. Framework-free.
 */

/** Mirrors `enum CrmDetailKind` in `prisma/crm.prisma`. */
export type CrmDetailKind =
  | 'mobile'
  | 'telephone'
  | 'email'
  | 'address'
  | 'facebook'
  | 'messenger'
  | 'instagram'
  | 'whatsapp'
  | 'viber'
  | 'telegram'
  /** A web page (#268): opened as a link, https only. */
  | 'website';

/** Mirrors `enum CrmSubject`. */
export type CrmSubject = 'contact' | 'company' | 'company_contact' | 'detail';

/** What a change-log row records. */
export type CrmChangeField =
  | 'created'
  | 'name'
  | 'note'
  | 'title'
  /** #268: the record's country (codes), a person's nickname and birthday, a company's numbers. */
  | 'country'
  | 'nickname'
  | 'birthday'
  | 'registration_number'
  | 'tax_id'
  | 'value'
  | 'label'
  | 'primary'
  | 'archived'
  | 'restored'
  /** On the kept contact: another was merged into it (`fromValue` its name). On the merged one: into whom (`toValue`). */
  | 'merged';

/**
 * Who a detail belongs to: the contact as themselves, the contact at a
 * company, or a company. Exactly one — the database's CHECK says the same.
 */
export type CrmDetailOwner =
  | { kind: 'contact'; contactId: string }
  | { kind: 'company_contact'; companyContactId: string }
  | { kind: 'company'; companyId: string };

/**
 * Every reason a CRM operation is refused. Each has ONE sentence in
 * `CRM_REFUSAL_MESSAGES`, shown on the screen as it is.
 */
export type CrmRefusal =
  | 'not_signed_in'
  | 'not_found'
  | 'conflict'
  | 'archived'
  | 'limit_reached'
  | 'throttled'
  | 'invalid_name'
  | 'invalid_note'
  | 'invalid_title'
  /** #268: a country not on the list, a nickname too long, a day that does not exist, an org number or TIN with odd characters. */
  | 'invalid_country'
  | 'invalid_nickname'
  | 'invalid_birthday'
  | 'invalid_company_number'
  | 'invalid_detail'
  | 'invalid_owner'
  | 'already_linked'
  /** A contact merged into itself, or into one that was itself merged away (#256). */
  | 'invalid_merge'
  /** That contact was already merged into another one. */
  | 'already_merged';
