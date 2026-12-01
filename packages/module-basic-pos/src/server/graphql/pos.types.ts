import { Field, Float, InputType, Int, ObjectType } from '@nestjs/graphql';

/*
 * The POS GraphQL shapes. Code-first, rendered from rows by the resolvers'
 * `render*` functions. Kinds, statuses and methods cross as documented STRINGS
 * (no `registerEnumType`), moments as ISO strings, a keymap as JSON text.
 *
 * ⚠ MONEY IS `Float` HOLDING WHOLE CENTAVOS. GraphQL's `Int` is 32-bit, which
 * caps at ₱21,474,836.47 — one line of 9999 × ₱1M is past it. A double holds
 * every integer up to 2^53 exactly, and the server refuses anything that is not
 * a safe integer (`checkPosPrice`, `planPayment`), so no fraction ever lands.
 */

@ObjectType('PosCategory')
export class PosCategoryType {
  @Field()
  id!: string;

  @Field()
  name!: string;

  @Field(() => Int)
  sortOrder!: number;

  @Field(() => String, { nullable: true })
  archivedAt!: string | null;
}

/** How an order is served: "Dine-in", "Takeout". */
@ObjectType('PosOrderTypeOption')
export class PosOrderTypeOptionType {
  @Field()
  id!: string;

  @Field()
  name!: string;

  @Field(() => Int)
  sortOrder!: number;

  /** The type a new order starts with; at most one per store. */
  @Field()
  isDefault!: boolean;

  @Field(() => String, { nullable: true })
  archivedAt!: string | null;
}

@ObjectType('PosVariant')
export class PosVariantType {
  @Field()
  id!: string;

  @Field()
  itemId!: string;

  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  code!: string | null;

  /** Centavos. */
  @Field(() => Float)
  price!: number;

  /**
   * Centavos, or null — when none was entered, AND when the viewer may not see
   * costs (`costsVisible` on the catalogue says which).
   */
  @Field(() => Float, { nullable: true })
  cost!: number | null;

  @Field(() => Int)
  sortOrder!: number;

  @Field(() => String, { nullable: true })
  archivedAt!: string | null;

  /** When it was marked not available (issue #37); null is available. The item's own switch wins. */
  @Field(() => String, { nullable: true })
  unavailableAt!: string | null;
}

@ObjectType('PosItem')
export class PosItemType {
  @Field()
  id!: string;

  /** `product` or `service`. */
  @Field()
  kind!: string;

  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  code!: string | null;

  /** One line for the till, or null. */
  @Field(() => String, { nullable: true })
  description!: string | null;

  /** Centavos. Unused while the item has live variants: the till asks for one. */
  @Field(() => Float)
  price!: number;

  /** Centavos, or null — see `PosVariant.cost`. */
  @Field(() => Float, { nullable: true })
  cost!: number | null;

  @Field(() => String, { nullable: true })
  categoryId!: string | null;

  @Field(() => String, { nullable: true })
  archivedAt!: string | null;

  /** When it was marked not available (issue #37); null is available. Still in the catalogue, greyed out on the till. */
  @Field(() => String, { nullable: true })
  unavailableAt!: string | null;

  /** In the picker's order. Archived ones only when the catalogue was asked for them. */
  @Field(() => [PosVariantType])
  variants!: PosVariantType[];
}

/** What one availability switch named (issue #37). */
@ObjectType('PosAvailabilityChange')
export class PosAvailabilityChangeType {
  @Field(() => Int)
  items!: number;

  @Field(() => Int)
  variants!: number;
}

@ObjectType('PosCatalogue')
export class PosCatalogueType {
  @Field(() => [PosCategoryType])
  categories!: PosCategoryType[];

  @Field(() => [PosOrderTypeOptionType])
  orderTypes!: PosOrderTypeOptionType[];

  @Field(() => [PosItemType])
  items!: PosItemType[];

  /** Whether costs are in this answer: the viewer holds `pos:manage_items` or `pos:reports`. */
  @Field()
  costsVisible!: boolean;
}

/** An item's or a variant's place in the store's "most ordered" ranking (issue #47): 1 is the most. */
@ObjectType('PosRank')
export class PosRankType {
  @Field()
  id!: string;

  /** Ties share a rank ("1, 2, 2, 4"). */
  @Field(() => Int)
  rank!: number;
}

/** The store's last daily ranking. Only what was ordered in the 7 days before it is listed. */
@ObjectType('PosRanks')
export class PosRanksType {
  @Field(() => [PosRankType])
  items!: PosRankType[];

  @Field(() => [PosRankType])
  variants!: PosRankType[];
}

// ── customers: the CRM's contacts (#252) ────────────────────────────────────

@ObjectType('PosContactDetail')
export class PosContactDetailType {
  @Field()
  id!: string;

  /** `mobile`, `telephone`, `email`, `address`, `facebook`, `messenger`, `instagram`, `whatsapp`, `viber`, `telegram` or `website`. */
  @Field()
  kind!: string;

  @Field()
  value!: string;

  /** "Home", "Office" — or empty. */
  @Field()
  label!: string;

  @Field()
  primary!: boolean;
}

/** One way to pick a contact: "Mark (Personal)", or "Mark (Company A)" with `companyId`. */
@ObjectType('PosContactEntry')
export class PosContactEntryType {
  @Field()
  contactId!: string;

  @Field()
  contactName!: string;

  /** Null: the contact as themselves. */
  @Field(() => String, { nullable: true })
  companyId!: string | null;

  @Field(() => String, { nullable: true })
  companyName!: string | null;

  /** Their title at the company, or empty. */
  @Field()
  title!: string;

  /** "Mark (Personal)", "Mark (Company A)". */
  @Field()
  label!: string;

  /** What tells two entries apart in a list. */
  @Field(() => String, { nullable: true })
  phone!: string | null;

  @Field(() => String, { nullable: true })
  email!: string | null;

  @Field(() => [PosContactDetailType])
  details!: PosContactDetailType[];
}

@ObjectType('PosContactGroup')
export class PosContactGroupType {
  @Field()
  contactId!: string;

  @Field()
  name!: string;

  @Field(() => [PosContactEntryType])
  entries!: PosContactEntryType[];
}

/** A possible duplicate of a quick add. */
@ObjectType('PosContactDuplicate')
export class PosContactDuplicateType {
  @Field()
  contactId!: string;

  @Field()
  name!: string;

  /** `same_name`, `similar_name`, `same_phone`, `same_email`, `same_detail`. */
  @Field(() => [String])
  reasons!: string[];

  @Field(() => [PosContactEntryType])
  entries!: PosContactEntryType[];
}

/**
 * What a linked order's customer reads as TODAY in the CRM. The order's own
 * `customerName`, `customerCompanyName` and `customerContact` are the values
 * at the time.
 */
@ObjectType('PosCustomerNow')
export class PosCustomerNowType {
  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  companyName!: string | null;

  /** The picked phone or e-mail, else the entry's primary one. */
  @Field(() => String, { nullable: true })
  contact!: string | null;

  /** The contact, their company or the link was archived in the CRM since. */
  @Field()
  archived!: boolean;
}

@ObjectType('PosSettings')
export class PosSettingsType {
  /** The WORKSPACE's IANA zone, such as `Asia/Manila` — read-only here; edited with the workspace. */
  @Field()
  timeZone!: string;

  /** The effective `PosKeymap` (defaults filled in), as JSON text. */
  @Field()
  keymap!: string;

  /** The order reference options the till offers, in the store's order; empty for none (issue #30). */
  @Field(() => [String])
  referenceOptions!: string[];

  /** The reference a new order starts with, one of `referenceOptions`; null for none. */
  @Field(() => String, { nullable: true })
  defaultReference!: string | null;

  /** The store's order sounds (issue #68), `PosAlertTones` as JSON text, defaults filled in. */
  @Field()
  alertTones!: string;

  /** 0 while the store has saved nothing. */
  @Field(() => Int)
  version!: number;
}

/**
 * One person's order sounds in a store (issue #68): the store's, and their own
 * when they kept one. Each is `PosAlertTones` as JSON text.
 */
@ObjectType('PosMyAlertTones')
export class PosMyAlertTonesType {
  @Field()
  store!: string;

  /** Null: this person follows the store's sounds. */
  @Field(() => String, { nullable: true })
  mine!: string | null;
}

/** A change in the store. `sync` first on every (re)subscribe: read everything again. */
@ObjectType('PosEvent')
export class PosEventType {
  /** `sync`, `catalogue`, `customers`, `settings` or `order`. */
  @Field()
  kind!: string;

  @Field(() => String, { nullable: true })
  orderId!: string | null;

  @Field(() => String, { nullable: true })
  actorId!: string | null;
}

@InputType('SavePosVariantInput')
export class SavePosVariantInputType {
  /** An existing variant of the item; omitted for a new one. */
  @Field(() => String, { nullable: true })
  id?: string | null;

  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  code?: string | null;

  @Field(() => Float)
  price!: number;

  @Field(() => Float, { nullable: true })
  cost?: number | null;
}

@InputType('SavePosItemInput')
export class SavePosItemInputType {
  /** Omitted: a new item. */
  @Field(() => String, { nullable: true })
  id?: string | null;

  /** `product` or `service`. */
  @Field()
  kind!: string;

  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  code?: string | null;

  /** Null or empty clears it. Omitted: unchanged. */
  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => Float)
  price!: number;

  @Field(() => Float, { nullable: true })
  cost?: number | null;

  @Field(() => String, { nullable: true })
  categoryId?: string | null;

  /** The WHOLE list, in order; an existing one left out is archived. Omitted: unchanged. */
  @Field(() => [SavePosVariantInputType], { nullable: true })
  variants?: SavePosVariantInputType[] | null;
}

/** A quick add from the till's customer picker. Only the name is needed. */
@InputType('AddPosContactInput')
export class AddPosContactInputType {
  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  phone?: string | null;

  @Field(() => String, { nullable: true })
  email?: string | null;

  /** "Mark (Company A)": an existing company by name, or a new one. Blank: personal. */
  @Field(() => String, { nullable: true })
  companyName?: string | null;
}

// ── orders ──────────────────────────────────────────────────────────────────

@ObjectType('PosDiscount')
export class PosDiscountType {
  /** `amount` (value in centavos) or `percent` (value in basis points: 1000 = 10%). */
  @Field()
  kind!: string;

  @Field(() => Float)
  value!: number;

  @Field()
  reason!: string;

  @Field(() => String, { nullable: true })
  givenById!: string | null;

  @Field(() => String, { nullable: true })
  givenAt!: string | null;
}

@ObjectType('PosOrderLine')
export class PosOrderLineType {
  @Field()
  id!: string;

  @Field()
  itemId!: string;

  @Field(() => String, { nullable: true })
  variantId!: string | null;

  /** The copies taken when the line was added: a later price change never shows here. */
  @Field()
  name!: string;

  @Field()
  kind!: string;

  @Field(() => String, { nullable: true })
  variantName!: string | null;

  @Field(() => String, { nullable: true })
  code!: string | null;

  @Field(() => String, { nullable: true })
  categoryName!: string | null;

  @Field(() => Float)
  unitPrice!: number;

  /** Null when none was entered AND when the viewer may not see costs. */
  @Field(() => Float, { nullable: true })
  unitCost!: number | null;

  @Field(() => Int)
  quantity!: number;

  @Field(() => String, { nullable: true })
  note!: string | null;

  @Field(() => PosDiscountType, { nullable: true })
  discount!: PosDiscountType | null;

  /** What the line's own discount took off. */
  @Field(() => Float)
  discountAmount!: number;

  @Field(() => Float)
  gross!: number;

  /** As printed: gross − its discount. */
  @Field(() => Float)
  total!: number;

  /** What the customer actually paid for it, after its share of the order discount. */
  @Field(() => Float)
  net!: number;

  /** Units already given back. */
  @Field(() => Int)
  refundedQuantity!: number;
}

@ObjectType('PosRefund')
export class PosRefundType {
  @Field()
  id!: string;

  @Field(() => Float)
  amount!: number;

  @Field()
  method!: string;

  @Field()
  reason!: string;

  @Field()
  refundedById!: string;

  @Field()
  refundedAt!: string;
}

/** An order, whole: what the till, the receipt and the order detail show. */
@ObjectType('PosOrder')
export class PosOrderType {
  @Field()
  id!: string;

  /** `open`, `unpaid`, `paid`, `cancelled` or `voided`. */
  @Field()
  status!: string;

  /** Send it back with every change: a change made on an older version is refused. */
  @Field(() => Int)
  version!: number;

  /** Null while open, and for a cancelled order. */
  @Field(() => Int, { nullable: true })
  number!: number | null;

  @Field(() => String, { nullable: true })
  label!: string | null;

  /** How it is served: the type's id, and its name as copied when it was set. */
  @Field(() => String, { nullable: true })
  orderTypeId!: string | null;

  @Field(() => String, { nullable: true })
  orderTypeName!: string | null;

  /** ⚠ Legacy (before #252): the POS's own customer list. Null on every new order. */
  @Field(() => String, { nullable: true })
  customerId!: string | null;

  /** The CRM contact (#252), null for a walk-in. */
  @Field(() => String, { nullable: true })
  crmContactId!: string | null;

  /** The company, when picked as "Mark (Company A)". */
  @Field(() => String, { nullable: true })
  crmCompanyId!: string | null;

  /** The exact phone or e-mail picked. */
  @Field(() => String, { nullable: true })
  crmDetailId!: string | null;

  /** AT THE TIME: the contact's name when linked — or a walk-in's free text, or null. */
  @Field(() => String, { nullable: true })
  customerName!: string | null;

  /** AT THE TIME: the company's name when linked. */
  @Field(() => String, { nullable: true })
  customerCompanyName!: string | null;

  /** AT THE TIME: the picked phone or e-mail — or a walk-in's typed contact. */
  @Field(() => String, { nullable: true })
  customerContact!: string | null;

  /** TODAY, from the CRM. Null for a walk-in, and when the CRM cannot be reached. */
  @Field(() => PosCustomerNowType, { nullable: true })
  customerNow!: PosCustomerNowType | null;

  /** A linked order whose customer the CRM could not be asked about: show the values at the time, saying so. */
  @Field()
  customerNowUnavailable!: boolean;

  @Field(() => [PosOrderLineType])
  lines!: PosOrderLineType[];

  @Field(() => Float)
  gross!: number;

  @Field(() => Float)
  lineDiscounts!: number;

  @Field(() => Float)
  subtotal!: number;

  @Field(() => PosDiscountType, { nullable: true })
  discount!: PosDiscountType | null;

  @Field(() => Float)
  orderDiscount!: number;

  @Field(() => Float)
  total!: number;

  @Field(() => String, { nullable: true })
  paymentMethod!: string | null;

  @Field(() => Float, { nullable: true })
  received!: number | null;

  @Field(() => Float, { nullable: true })
  change!: number | null;

  @Field(() => Float)
  tip!: number;

  @Field(() => String, { nullable: true })
  paymentReference!: string | null;

  @Field(() => Float)
  changeOwed!: number;

  /** `given` or `tip`, once owed change is settled. */
  @Field(() => String, { nullable: true })
  changeSettlement!: string | null;

  @Field(() => String, { nullable: true })
  changeSettledAt!: string | null;

  @Field(() => [PosRefundType])
  refunds!: PosRefundType[];

  @Field(() => Float)
  refunded!: number;

  /** `none`, `partly` or `full` — derived from the refunds, never stored. */
  @Field()
  refundState!: string;

  @Field()
  createdById!: string;

  @Field()
  createdAt!: string;

  @Field(() => String, { nullable: true })
  finalisedAt!: string | null;

  @Field(() => String, { nullable: true })
  finalisedById!: string | null;

  @Field()
  releasedUnpaid!: boolean;

  @Field(() => String, { nullable: true })
  paidAt!: string | null;

  @Field(() => String, { nullable: true })
  paidById!: string | null;

  @Field(() => String, { nullable: true })
  cancelledAt!: string | null;

  @Field(() => String, { nullable: true })
  cancelReason!: string | null;

  @Field(() => String, { nullable: true })
  voidedAt!: string | null;

  @Field(() => String, { nullable: true })
  voidReason!: string | null;
}

/** An order as a list shows it. */
@ObjectType('PosOrderSummary')
export class PosOrderSummaryType {
  @Field()
  id!: string;

  @Field()
  status!: string;

  @Field(() => Int)
  version!: number;

  @Field(() => Int, { nullable: true })
  number!: number | null;

  @Field(() => String, { nullable: true })
  label!: string | null;

  @Field(() => String, { nullable: true })
  orderTypeName!: string | null;

  @Field(() => String, { nullable: true })
  crmContactId!: string | null;

  /** At the time — see `PosOrder.customerName`. */
  @Field(() => String, { nullable: true })
  customerName!: string | null;

  @Field(() => String, { nullable: true })
  customerCompanyName!: string | null;

  /** Today — see `PosOrder.customerNow`. */
  @Field(() => PosCustomerNowType, { nullable: true })
  customerNow!: PosCustomerNowType | null;

  @Field()
  customerNowUnavailable!: boolean;

  @Field(() => Int)
  itemCount!: number;

  @Field(() => Float)
  total!: number;

  @Field(() => Float)
  changeOwed!: number;

  @Field(() => Float)
  refunded!: number;

  @Field()
  createdAt!: string;

  @Field(() => String, { nullable: true })
  finalisedAt!: string | null;

  /** Who released it unpaid, or took payment — the Unpaid tab shows who (guard rules). */
  @Field(() => String, { nullable: true })
  finalisedById!: string | null;

  @Field(() => String, { nullable: true })
  paidAt!: string | null;

  @Field(() => String, { nullable: true })
  cancelReason!: string | null;
}

@InputType('PosDiscountInput')
export class PosDiscountInputType {
  /** `amount` (centavos) or `percent` (basis points). */
  @Field()
  kind!: string;

  @Field(() => Float)
  value!: number;

  @Field()
  reason!: string;
}

@InputType('PayPosOrderInput')
export class PayPosOrderInputType {
  /** `cash`, `ewallet` or `card`. */
  @Field()
  method!: string;

  @Field(() => Float)
  received!: number;

  @Field(() => Float, { nullable: true })
  tip?: number | null;

  /** Cash only, and needs the customer's name and contact. */
  @Field(() => Float, { nullable: true })
  changeOwed?: number | null;

  @Field(() => String, { nullable: true })
  reference?: string | null;

  /** `crypto.randomUUID()`, once per payment attempt: a retry sends the same one. */
  @Field()
  clientId!: string;
}

@InputType('PosRefundLineInput')
export class PosRefundLineInputType {
  @Field()
  lineId!: string;

  @Field(() => Int)
  quantity!: number;

  /** The units went back on the shelf ("Put back in stock?"). Omitted: not. */
  @Field(() => Boolean, { nullable: true })
  restock?: boolean | null;
}

/** How many of an item or variant the stock app says are left (INVENTORY-PLAN §6). */
@ObjectType('PosStockLevel')
export class PosStockLevelType {
  @Field()
  itemId!: string;

  @Field(() => String, { nullable: true })
  variantId!: string | null;

  /** Whole units the shelf can still make; null when the store does not count this one. */
  @Field(() => Int, { nullable: true })
  left!: number | null;
}

@ObjectType('PosStockLevels')
export class PosStockLevelsType {
  /** False when no stock app is connected: the till shows no counts at all. */
  @Field()
  counts!: boolean;

  @Field(() => [PosStockLevelType])
  levels!: PosStockLevelType[];
}

@InputType('RefundPosOrderInput')
export class RefundPosOrderInputType {
  /** By line. Omitted or empty: by `amount`. */
  @Field(() => [PosRefundLineInputType], { nullable: true })
  lines?: PosRefundLineInputType[] | null;

  @Field(() => Float, { nullable: true })
  amount?: number | null;

  /** How the money went back: `cash`, `ewallet` or `card`. */
  @Field()
  method!: string;

  @Field()
  reason!: string;

  @Field()
  clientId!: string;
}

// ── reports ─────────────────────────────────────────────────────────────────

@ObjectType('PosCountAmount')
export class PosCountAmountType {
  @Field(() => Int)
  count!: number;

  @Field(() => Float)
  amount!: number;
}

@ObjectType('PosSummary')
export class PosSummaryType {
  @Field(() => Int)
  orders!: number;

  @Field(() => Float)
  gross!: number;

  @Field(() => Float)
  discounts!: number;

  @Field(() => Float)
  refunds!: number;

  @Field(() => Float)
  netSales!: number;

  @Field(() => Float)
  averageOrder!: number;

  @Field(() => Float)
  tips!: number;

  @Field(() => Float)
  cash!: number;

  @Field(() => Float)
  ewallet!: number;

  @Field(() => Float)
  card!: number;

  @Field(() => Float)
  cashExpected!: number;

  /** Null when nothing sold had a cost: "no profit figure", not "₱0 profit". */
  @Field(() => Float, { nullable: true })
  profit!: number | null;

  /** Basis points of sales that had a cost entered. */
  @Field(() => Int)
  costCoverage!: number;

  @Field(() => PosCountAmountType)
  unpaidReleased!: PosCountAmountType;

  @Field(() => PosCountAmountType)
  unpaidCollected!: PosCountAmountType;

  @Field(() => PosCountAmountType)
  changeOwedOutstanding!: PosCountAmountType;

  @Field(() => PosCountAmountType)
  cancelled!: PosCountAmountType;
}

@ObjectType('PosBreakdownRow')
export class PosBreakdownRowType {
  @Field()
  key!: string;

  @Field()
  label!: string;

  @Field(() => Int)
  quantity!: number;

  @Field(() => Float)
  net!: number;

  @Field(() => Float, { nullable: true })
  cost!: number | null;

  @Field(() => Float, { nullable: true })
  profit!: number | null;
}

@ObjectType('PosSeriesPoint')
export class PosSeriesPointType {
  /** `YYYY-MM-DD` or `YYYY-MM`. */
  @Field()
  key!: string;

  @Field(() => Int)
  orders!: number;

  @Field(() => Float)
  sales!: number;

  @Field(() => Float)
  refunds!: number;
}

/** Days with no sale, counted from the store's first sale up to today. */
@ObjectType('PosZeroDays')
export class PosZeroDaysType {
  @Field(() => Int)
  zeroDays!: number;

  /** The days counted; 0 when the period is all before the first sale or after today. */
  @Field(() => Int)
  countedDays!: number;

  /** `YYYY-MM-DD`, the store's first sale day; null when it has never sold. */
  @Field(() => String, { nullable: true })
  firstSaleDay!: string | null;
}

@ObjectType('PosHourPoint')
export class PosHourPointType {
  @Field(() => Int)
  hour!: number;

  @Field(() => Int)
  orders!: number;

  @Field(() => Float)
  sales!: number;
}

@ObjectType('PosOwed')
export class PosOwedType {
  @Field()
  orderId!: string;

  @Field(() => Int, { nullable: true })
  number!: number | null;

  /** At the time — see `PosOrder.customerName`. */
  @Field(() => String, { nullable: true })
  customerName!: string | null;

  /** Today — see `PosOrder.customerNow`. */
  @Field(() => PosCustomerNowType, { nullable: true })
  customerNow!: PosCustomerNowType | null;

  @Field()
  customerNowUnavailable!: boolean;

  @Field(() => Float)
  amount!: number;

  @Field()
  since!: string;
}

@ObjectType('PosReport')
export class PosReportType {
  @Field()
  fromDay!: string;

  @Field()
  toDay!: string;

  @Field()
  timeZone!: string;

  @Field(() => PosSummaryType)
  summary!: PosSummaryType;

  /** One day: the same weekday last week. Longer: the same number of days before. */
  @Field(() => PosSummaryType)
  previous!: PosSummaryType;

  @Field()
  previousFromDay!: string;

  @Field()
  previousToDay!: string;

  /** `day` or `month`. */
  @Field()
  granularity!: string;

  @Field(() => PosZeroDaysType)
  zeroDays!: PosZeroDaysType;

  /** The comparison period's, counted the same way: from the same first sale. */
  @Field(() => PosZeroDaysType)
  previousZeroDays!: PosZeroDaysType;

  @Field(() => [PosSeriesPointType])
  series!: PosSeriesPointType[];

  /** The comparison period's series, bucketed like `series`: the dashboard's faint line. */
  @Field(() => [PosSeriesPointType])
  previousSeries!: PosSeriesPointType[];

  @Field(() => [PosBreakdownRowType])
  byItem!: PosBreakdownRowType[];

  @Field(() => [PosBreakdownRowType])
  byCategory!: PosBreakdownRowType[];

  /** `key` is the user id; `label` their name, or empty when the app cannot name them. */
  @Field(() => [PosBreakdownRowType])
  byStaff!: PosBreakdownRowType[];

  @Field(() => [PosHourPointType])
  byHour!: PosHourPointType[];

  @Field(() => [PosOwedType])
  unpaid!: PosOwedType[];

  @Field(() => [PosOwedType])
  changeOwed!: PosOwedType[];

  /** The figures are a lower bound: the period held more orders than one report reads. */
  @Field()
  truncated!: boolean;
}

// ── the setup import (issue #35) ────────────────────────────────────────────
//
// TYPED rows, never a file: the browser read the workbook with `readPosSetup`.
// Each row carries `line`, the row number Excel shows, so a problem the server
// finds still points at it. A list left out (null) is a tab NOT in the file:
// that part of the store is left alone. Money is centavos, as everywhere.

@InputType('PosSetupCategoryInput')
export class PosSetupCategoryInputType {
  @Field(() => Int)
  line!: number;

  @Field()
  name!: string;

  /** Null: keep the current one (0 for a new category). */
  @Field(() => Int, { nullable: true })
  sortOrder?: number | null;

  @Field()
  archived!: boolean;
}

@InputType('PosSetupOrderTypeInput')
export class PosSetupOrderTypeInputType {
  @Field(() => Int)
  line!: number;

  @Field()
  name!: string;

  @Field(() => Int, { nullable: true })
  sortOrder?: number | null;

  @Field()
  isDefault!: boolean;

  @Field()
  archived!: boolean;
}

@InputType('PosSetupItemInput')
export class PosSetupItemInputType {
  @Field(() => Int)
  line!: number;

  @Field(() => String, { nullable: true })
  code?: string | null;

  @Field()
  name!: string;

  /** `product` or `service`. */
  @Field()
  kind!: string;

  /** A category's name. */
  @Field(() => String, { nullable: true })
  category?: string | null;

  @Field(() => String, { nullable: true })
  description?: string | null;

  /** Null only for an item whose sizes carry the prices. */
  @Field(() => Float, { nullable: true })
  price?: number | null;

  @Field(() => Float, { nullable: true })
  cost?: number | null;

  @Field()
  archived!: boolean;
}

@InputType('PosSetupVariantInput')
export class PosSetupVariantInputType {
  @Field(() => Int)
  line!: number;

  /** Its item, by code; else `itemName`. */
  @Field(() => String, { nullable: true })
  itemCode?: string | null;

  @Field(() => String, { nullable: true })
  itemName?: string | null;

  @Field(() => String, { nullable: true })
  code?: string | null;

  @Field()
  name!: string;

  @Field(() => Float)
  price!: number;

  @Field(() => Float, { nullable: true })
  cost?: number | null;

  @Field(() => Int, { nullable: true })
  sortOrder?: number | null;

  @Field()
  archived!: boolean;
}

@InputType('PosSetupReferenceInput')
export class PosSetupReferenceInputType {
  @Field(() => Int)
  line!: number;

  @Field()
  option!: string;

  @Field()
  isDefault!: boolean;
}

/** How a row that could not be read is found again: so Replace never archives what it meant. */
@InputType('PosSetupKeyInput')
export class PosSetupKeyInputType {
  @Field(() => String, { nullable: true })
  code?: string | null;

  @Field()
  name!: string;
}

@InputType('PosSetupHeldInput')
export class PosSetupHeldInputType {
  @Field(() => [PosSetupKeyInputType])
  categories!: PosSetupKeyInputType[];

  @Field(() => [PosSetupKeyInputType])
  orderTypes!: PosSetupKeyInputType[];

  @Field(() => [PosSetupKeyInputType])
  items!: PosSetupKeyInputType[];

  @Field(() => [PosSetupKeyInputType])
  variants!: PosSetupKeyInputType[];

  @Field(() => [PosSetupKeyInputType])
  references!: PosSetupKeyInputType[];
}

@InputType('ImportPosSetupInput')
export class ImportPosSetupInputType {
  /** `merge` (Add and update) or `replace` (also archive what each sheet in the file leaves out). */
  @Field()
  mode!: string;

  /** Import the rest when some rows have errors. Off: any error refuses the whole file. */
  @Field()
  skipErrorRows!: boolean;

  @Field(() => [PosSetupCategoryInputType], { nullable: true })
  categories?: PosSetupCategoryInputType[] | null;

  @Field(() => [PosSetupOrderTypeInputType], { nullable: true })
  orderTypes?: PosSetupOrderTypeInputType[] | null;

  @Field(() => [PosSetupItemInputType], { nullable: true })
  items?: PosSetupItemInputType[] | null;

  @Field(() => [PosSetupVariantInputType], { nullable: true })
  variants?: PosSetupVariantInputType[] | null;

  @Field(() => [PosSetupReferenceInputType], { nullable: true })
  references?: PosSetupReferenceInputType[] | null;

  @Field(() => PosSetupHeldInputType)
  held!: PosSetupHeldInputType;
}

@ObjectType('PosSetupSheetOutcome')
export class PosSetupSheetOutcomeType {
  @Field()
  name!: string;

  @Field(() => Int)
  created!: number;

  @Field(() => Int)
  updated!: number;

  @Field(() => Int)
  archived!: number;
}

@ObjectType('PosSetupOutcome')
export class PosSetupOutcomeType {
  @Field(() => [PosSetupSheetOutcomeType])
  sheets!: PosSetupSheetOutcomeType[];
}
