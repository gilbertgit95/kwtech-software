import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';

/**
 * The CRM's GraphQL shapes. Enums cross as documented `String`s and dates as
 * ISO strings (backend rules: no `registerEnumType`, no custom scalars).
 */

@ObjectType('CrmDetail')
export class CrmDetailType {
  @Field() id!: string;
  /** `mobile`, `telephone`, `email`, `address`, `facebook`, `messenger`, `instagram`, `whatsapp`, `viber`, `telegram`, `website`. */
  @Field() kind!: string;
  @Field() value!: string;
  @Field() label!: string;
  @Field() primary!: boolean;
  @Field(() => Int) version!: number;
  @Field(() => String, { nullable: true }) archivedAt!: string | null;
}

/** One way to pick a contact: "Mark (Personal)", "Mark (Company A)". */
@ObjectType('CrmPickEntry')
export class CrmPickEntryType {
  @Field() contactId!: string;
  @Field() contactName!: string;
  @Field(() => String, { nullable: true }) companyId!: string | null;
  @Field(() => String, { nullable: true }) companyName!: string | null;
  @Field(() => String, { nullable: true }) companyContactId!: string | null;
  @Field() title!: string;
  @Field() label!: string;
  @Field(() => String, { nullable: true }) phone!: string | null;
  @Field(() => String, { nullable: true }) email!: string | null;
}

@ObjectType('CrmNamePeriod')
export class CrmNamePeriodType {
  @Field() name!: string;
  @Field(() => String, { nullable: true }) since!: string | null;
  @Field(() => String, { nullable: true }) until!: string | null;
}

@ObjectType('CrmContactDuplicate')
export class CrmContactDuplicateType {
  @Field() contactId!: string;
  @Field() name!: string;
  /** `same_name`, `similar_name`, `same_phone`, `same_email`, `same_detail`. */
  @Field(() => [String]) reasons!: string[];
  @Field() archived!: boolean;
  @Field(() => [CrmPickEntryType]) entries!: CrmPickEntryType[];
}

@ObjectType('CrmCompanyDuplicate')
export class CrmCompanyDuplicateType {
  @Field() companyId!: string;
  @Field() name!: string;
  /** ISO 3166 code, or null (#268). */
  @Field(() => String, { nullable: true }) countryCode!: string | null;
  /** As a contact's, plus `same_registration` and `same_tax_id` (#268). */
  @Field(() => [String]) reasons!: string[];
  @Field() archived!: boolean;
  @Field(() => String, { nullable: true }) phone!: string | null;
  @Field(() => String, { nullable: true }) email!: string | null;
}

@ObjectType('CrmDuplicates')
export class CrmDuplicatesType {
  @Field(() => [CrmContactDuplicateType]) contacts!: CrmContactDuplicateType[];
  @Field(() => [CrmCompanyDuplicateType]) companies!: CrmCompanyDuplicateType[];
}

@ObjectType('CrmContactSummary')
export class CrmContactSummaryType {
  @Field() id!: string;
  @Field() name!: string;
  /** '' for none (#268). */
  @Field() nickname!: string;
  @Field(() => String, { nullable: true }) countryCode!: string | null;
  @Field(() => String, { nullable: true }) archivedAt!: string | null;
  @Field(() => [String]) companies!: string[];
  @Field(() => String, { nullable: true }) phone!: string | null;
  @Field(() => String, { nullable: true }) email!: string | null;
}

@ObjectType('CrmContactPage')
export class CrmContactPageType {
  @Field(() => [CrmContactSummaryType]) items!: CrmContactSummaryType[];
  @Field(() => String, { nullable: true }) nextCursor!: string | null;
}

@ObjectType('CrmCompanySummary')
export class CrmCompanySummaryType {
  @Field() id!: string;
  @Field() name!: string;
  @Field(() => String, { nullable: true }) countryCode!: string | null;
  @Field(() => String, { nullable: true }) archivedAt!: string | null;
  @Field(() => Int) contactCount!: number;
  @Field(() => String, { nullable: true }) phone!: string | null;
  @Field(() => String, { nullable: true }) email!: string | null;
}

@ObjectType('CrmCompanyPage')
export class CrmCompanyPageType {
  @Field(() => [CrmCompanySummaryType]) items!: CrmCompanySummaryType[];
  @Field(() => String, { nullable: true }) nextCursor!: string | null;
}

/** A contact at a company, as the Company contacts tab lists it. */
@ObjectType('CrmCompanyContactRow')
export class CrmCompanyContactRowType {
  @Field() id!: string;
  @Field() title!: string;
  @Field(() => Int) version!: number;
  @Field(() => String, { nullable: true }) archivedAt!: string | null;
  @Field() contactId!: string;
  @Field() contactName!: string;
  @Field() contactArchived!: boolean;
  @Field() companyId!: string;
  @Field() companyName!: string;
  @Field() companyArchived!: boolean;
  @Field(() => String, { nullable: true }) phone!: string | null;
  @Field(() => String, { nullable: true }) email!: string | null;
}

@ObjectType('CrmCompanyContactPage')
export class CrmCompanyContactPageType {
  @Field(() => [CrmCompanyContactRowType]) items!: CrmCompanyContactRowType[];
  @Field(() => String, { nullable: true }) nextCursor!: string | null;
}

/** A contact's link to a company, as the contact's page shows it. */
@ObjectType('CrmContactCompany')
export class CrmContactCompanyType {
  @Field() id!: string;
  @Field() title!: string;
  @Field(() => Int) version!: number;
  @Field(() => String, { nullable: true }) archivedAt!: string | null;
  @Field() companyId!: string;
  @Field() companyName!: string;
  @Field() companyArchived!: boolean;
  @Field(() => [CrmDetailType]) details!: CrmDetailType[];
}

/** #284: the account a contact is linked to. `state` is `member`, `former_member` or `unknown` (a documented String). */
@ObjectType('CrmLinkedMember')
export class CrmLinkedMemberType {
  @Field() userId!: string;
  @Field(() => String, { nullable: true }) displayName!: string | null;
  @Field(() => String, { nullable: true }) email!: string | null;
  @Field() state!: string;
}

/** #284: a member the link picker offers, and the contact that already has them, if any. */
@ObjectType('CrmLinkableMember')
export class CrmLinkableMemberType {
  @Field() userId!: string;
  @Field() displayName!: string;
  @Field(() => String, { nullable: true }) email!: string | null;
  @Field(() => String, { nullable: true }) linkedContactId!: string | null;
  @Field(() => String, { nullable: true }) linkedContactName!: string | null;
}

@ObjectType('CrmContact')
export class CrmContactType {
  @Field() id!: string;
  @Field() name!: string;
  @Field() note!: string;
  @Field(() => Int) version!: number;
  @Field(() => String, { nullable: true }) archivedAt!: string | null;
  /** Merged into another contact (#256): archived, and everything moved there. */
  @Field(() => String, { nullable: true }) mergedIntoId!: string | null;
  /** #268: an ISO 3166 code; a nickname ('' for none); a birthday, `YYYY-MM-DD` or `--MM-DD` with no year. */
  @Field(() => String, { nullable: true }) countryCode!: string | null;
  @Field() nickname!: string;
  @Field(() => String, { nullable: true }) birthday!: string | null;
  /** #284: the organization member this person is, or null. */
  @Field(() => CrmLinkedMemberType, { nullable: true }) member!: CrmLinkedMemberType | null;
  @Field() createdAt!: string;
  @Field() updatedAt!: string;
  /** Their personal details. */
  @Field(() => [CrmDetailType]) details!: CrmDetailType[];
  @Field(() => [CrmContactCompanyType]) companies!: CrmContactCompanyType[];
  @Field(() => [CrmPickEntryType]) entries!: CrmPickEntryType[];
  @Field(() => [CrmNamePeriodType]) nameHistory!: CrmNamePeriodType[];
  @Field(() => [CrmContactDuplicateType]) duplicates!: CrmContactDuplicateType[];
}

/** A company's link to a contact, as the company's page shows it. */
@ObjectType('CrmCompanyMember')
export class CrmCompanyMemberType {
  @Field() id!: string;
  @Field() title!: string;
  @Field(() => Int) version!: number;
  @Field(() => String, { nullable: true }) archivedAt!: string | null;
  @Field() contactId!: string;
  @Field() contactName!: string;
  @Field() contactArchived!: boolean;
  @Field(() => [CrmDetailType]) details!: CrmDetailType[];
}

@ObjectType('CrmCompany')
export class CrmCompanyType {
  @Field() id!: string;
  @Field() name!: string;
  @Field() note!: string;
  /** #268: an ISO 3166 code, the org (registration) number and the TIN, each or none. */
  @Field(() => String, { nullable: true }) countryCode!: string | null;
  @Field(() => String, { nullable: true }) registrationNumber!: string | null;
  @Field(() => String, { nullable: true }) taxId!: string | null;
  @Field(() => Int) version!: number;
  @Field(() => String, { nullable: true }) archivedAt!: string | null;
  @Field() createdAt!: string;
  @Field() updatedAt!: string;
  @Field(() => [CrmDetailType]) details!: CrmDetailType[];
  @Field(() => [CrmCompanyMemberType]) contacts!: CrmCompanyMemberType[];
  @Field(() => [CrmNamePeriodType]) nameHistory!: CrmNamePeriodType[];
  @Field(() => [CrmCompanyDuplicateType]) duplicates!: CrmCompanyDuplicateType[];
}

@ObjectType('CrmChange')
export class CrmChangeType {
  @Field() id!: string;
  @Field() subject!: string;
  @Field() subjectId!: string;
  @Field() field!: string;
  @Field(() => String, { nullable: true }) fromValue!: string | null;
  @Field(() => String, { nullable: true }) toValue!: string | null;
  @Field() actorId!: string;
  @Field(() => String, { nullable: true }) actorName!: string | null;
  @Field() createdAt!: string;
}

@ObjectType('CrmEvent')
export class CrmEventType {
  /** `sync` on every (re)subscribe, then `changed`. */
  @Field() kind!: string;
  @Field(() => String, { nullable: true }) subject!: string | null;
  @Field(() => String, { nullable: true }) id!: string | null;
  @Field(() => String, { nullable: true }) contactId!: string | null;
  @Field(() => String, { nullable: true }) companyId!: string | null;
  @Field(() => String, { nullable: true }) actorId!: string | null;
}

// ── inputs ──────────────────────────────────────────────────────────────────

@InputType('CrmDetailInput')
export class CrmDetailInputType {
  @Field() kind!: string;
  @Field() value!: string;
  @Field(() => String, { nullable: true }) label?: string | null;
  @Field(() => Boolean, { nullable: true }) primary?: boolean | null;
}

@InputType('CreateCrmContactInput')
export class CreateCrmContactInputType {
  @Field() name!: string;
  @Field(() => String, { nullable: true }) note?: string | null;
  @Field(() => [CrmDetailInputType], { nullable: true }) details?: CrmDetailInputType[] | null;
  /** Add them at this company, their details going on that link. */
  @Field(() => String, { nullable: true }) companyId?: string | null;
  @Field(() => String, { nullable: true }) title?: string | null;
  /** #268. Null or '' is none. */
  @Field(() => String, { nullable: true }) countryCode?: string | null;
  @Field(() => String, { nullable: true }) nickname?: string | null;
  /** `YYYY-MM-DD`, or `--MM-DD` when the year is not known. */
  @Field(() => String, { nullable: true }) birthday?: string | null;
}

@InputType('CreateCrmCompanyInput')
export class CreateCrmCompanyInputType {
  @Field() name!: string;
  @Field(() => String, { nullable: true }) note?: string | null;
  @Field(() => [CrmDetailInputType], { nullable: true }) details?: CrmDetailInputType[] | null;
  /** #268. Null or '' is none. */
  @Field(() => String, { nullable: true }) countryCode?: string | null;
  @Field(() => String, { nullable: true }) registrationNumber?: string | null;
  @Field(() => String, { nullable: true }) taxId?: string | null;
}

/** Exactly one owner: the contact (personal), the contact at a company, or the company. */
@InputType('AddCrmDetailInput')
export class AddCrmDetailInputType {
  @Field(() => String, { nullable: true }) contactId?: string | null;
  @Field(() => String, { nullable: true }) companyContactId?: string | null;
  @Field(() => String, { nullable: true }) companyId?: string | null;
  @Field() kind!: string;
  @Field() value!: string;
  @Field(() => String, { nullable: true }) label?: string | null;
  @Field(() => Boolean, { nullable: true }) primary?: boolean | null;
}

/**
 * An edit of a contact. Null: unchanged. For the #268 fields an EMPTY string
 * clears the value.
 */
@InputType('UpdateCrmContactInput')
export class UpdateCrmContactInputType {
  @Field(() => String, { nullable: true }) name?: string | null;
  @Field(() => String, { nullable: true }) note?: string | null;
  @Field(() => String, { nullable: true }) countryCode?: string | null;
  @Field(() => String, { nullable: true }) nickname?: string | null;
  @Field(() => String, { nullable: true }) birthday?: string | null;
}

/** An edit of a company, as `UpdateCrmContactInput`. */
@InputType('UpdateCrmCompanyInput')
export class UpdateCrmCompanyInputType {
  @Field(() => String, { nullable: true }) name?: string | null;
  @Field(() => String, { nullable: true }) note?: string | null;
  @Field(() => String, { nullable: true }) countryCode?: string | null;
  @Field(() => String, { nullable: true }) registrationNumber?: string | null;
  @Field(() => String, { nullable: true }) taxId?: string | null;
}

@InputType('UpdateCrmDetailInput')
export class UpdateCrmDetailInputType {
  @Field(() => String, { nullable: true }) value?: string | null;
  @Field(() => String, { nullable: true }) label?: string | null;
  @Field(() => Boolean, { nullable: true }) primary?: boolean | null;
}

@InputType('CrmDetailProbeInput')
export class CrmDetailProbeInputType {
  @Field() kind!: string;
  @Field() value!: string;
}

/** What the adding form has typed so far. */
@InputType('CrmDuplicateProbeInput')
export class CrmDuplicateProbeInputType {
  /** `contact` or `company`. */
  @Field() kind!: string;
  @Field() name!: string;
  @Field(() => [CrmDetailProbeInputType], { nullable: true }) details?: CrmDetailProbeInputType[] | null;
  /** A company's country, org number and TIN so far (#268); ignored for a contact. */
  @Field(() => String, { nullable: true }) countryCode?: string | null;
  @Field(() => String, { nullable: true }) registrationNumber?: string | null;
  @Field(() => String, { nullable: true }) taxId?: string | null;
  /** The record being viewed, left out of its own list. */
  @Field(() => String, { nullable: true }) excludeId?: string | null;
}

/** One app's part of a merge, done (#256). */
@ObjectType('CrmMergeStep')
export class CrmMergeStepType {
  /** `pos`, `books`, `booking`, `stock`. */
  @Field() app!: string;
  /** How many of that app's records were moved to the kept contact. */
  @Field(() => Int) moved!: number;
}

/** A merge of two contacts, and how far it got (#256). */
@ObjectType('CrmMerge')
export class CrmMergeType {
  @Field() id!: string;
  @Field() keptContactId!: string;
  @Field() mergedContactId!: string;
  /** Every app moved its links. False: ask for the same merge again to finish it. */
  @Field() completed!: boolean;
  @Field(() => [CrmMergeStepType]) done!: CrmMergeStepType[];
  /** The app that could not move its links yet, if one stopped it. */
  @Field(() => String, { nullable: true }) waitingFor!: string | null;
}
