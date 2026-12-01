/**
 * Every GraphQL document this module sends, as data.
 *
 * A document is the ONE part of a typed client that nothing typechecks: a
 * renamed field or a moved argument is a runtime refusal on a screen. Lifted out
 * here, the host hands every one of them to `graphql`'s own validator against
 * the schema it serves — `apps/web-server/test/module-operations.test.ts`.
 *
 * ⚠ FRAMEWORK-FREE, and exported from the package ROOT rather than `/react`, so
 * a server validating them never resolves React to read a string.
 */

const CATEGORY = 'id name sortOrder archivedAt';
const ORDER_TYPE_OPTION = 'id name sortOrder isDefault archivedAt';
const VARIANT = 'id itemId name code price cost sortOrder archivedAt unavailableAt';
const ITEM = `id kind name code description price cost categoryId archivedAt unavailableAt variants { ${VARIANT} }`;
const CONTACT_DETAIL = 'id kind value label primary';
const CONTACT_ENTRY = `contactId contactName companyId companyName title label phone email details { ${CONTACT_DETAIL} }`;
const CUSTOMER_NOW = 'customerNow { name companyName contact archived } customerNowUnavailable';
const SETTINGS = 'timeZone keymap referenceOptions defaultReference alertTones version';
const DISCOUNT = 'kind value reason givenById givenAt';
const LINE = `id itemId variantId name kind variantName code categoryName unitPrice unitCost quantity note discount { ${DISCOUNT} } discountAmount gross total net refundedQuantity`;
const ORDER = `id status version number label orderTypeId orderTypeName customerId crmContactId crmCompanyId crmDetailId customerName customerCompanyName customerContact ${CUSTOMER_NOW} lines { ${LINE} } gross lineDiscounts subtotal discount { ${DISCOUNT} } orderDiscount total paymentMethod received change tip paymentReference changeOwed changeSettlement changeSettledAt refunds { id amount method reason refundedById refundedAt } refunded refundState createdById createdAt finalisedAt finalisedById releasedUnpaid paidAt paidById cancelledAt cancelReason voidedAt voidReason`;
const ORDER_SUMMARY = `id status version number label orderTypeName crmContactId customerName customerCompanyName ${CUSTOMER_NOW} itemCount total changeOwed refunded createdAt finalisedAt finalisedById paidAt cancelReason`;
const COUNT = 'count amount';
const SUMMARY = `orders gross discounts refunds netSales averageOrder tips cash ewallet card cashExpected profit costCoverage unpaidReleased { ${COUNT} } unpaidCollected { ${COUNT} } changeOwedOutstanding { ${COUNT} } cancelled { ${COUNT} }`;
const BREAKDOWN = 'key label quantity net cost profit';
const OWED = `orderId number customerName ${CUSTOMER_NOW} amount since`;
const ZERO_DAYS = 'zeroDays countedDays firstSaleDay';
const ORDER_VARS = '$orderId: String!, $version: Int!';
const ORDER_ARGS = 'orderId: $orderId, version: $version';
const SCOPE_VARS = '$organizationId: String!, $workspaceId: String!';
const SCOPE_ARGS = 'organizationId: $organizationId, workspaceId: $workspaceId';

export const POS_OPERATIONS = {
  // ── the catalogue ─────────────────────────────────────────────────────────

  /** What a till loads once and searches in the browser. Costs only for those who may see them. */
  posCatalogue: `query PosCatalogue(${SCOPE_VARS}, $includeArchived: Boolean) {
    posCatalogue(${SCOPE_ARGS}, includeArchived: $includeArchived) {
      categories { ${CATEGORY} } orderTypes { ${ORDER_TYPE_OPTION} } items { ${ITEM} } costsVisible
    }
  }`,

  /** The till's "3 left": how many of each item and variant the stock app says are left. */
  posStockLevels: `query PosStockLevels(${SCOPE_VARS}) {
    posStockLevels(${SCOPE_ARGS}) { counts levels { itemId variantId left } }
  }`,

  /** "Most ordered first" (issue #47): read once when a sell view opens, never on a live event. */
  posRanks: `query PosRanks(${SCOPE_VARS}) {
    posRanks(${SCOPE_ARGS}) { items { id rank } variants { id rank } }
  }`,

  savePosItem: `mutation SavePosItem(${SCOPE_VARS}, $input: SavePosItemInput!) {
    savePosItem(${SCOPE_ARGS}, input: $input) { ${ITEM} }
  }`,

  setPosItemArchived: `mutation SetPosItemArchived(${SCOPE_VARS}, $itemId: String!, $archived: Boolean!) {
    setPosItemArchived(${SCOPE_ARGS}, itemId: $itemId, archived: $archived) { ${ITEM} }
  }`,

  /** "Not available" and back, for one item or a selection (issue #37). One transaction, one live event. */
  setPosAvailability: `mutation SetPosAvailability(${SCOPE_VARS}, $itemIds: [String!]!, $variantIds: [String!]!, $available: Boolean!) {
    setPosAvailability(${SCOPE_ARGS}, itemIds: $itemIds, variantIds: $variantIds, available: $available) { items variants }
  }`,

  /** The store's setup from Excel (issue #35): typed rows, planned again on the server. */
  importPosSetup: `mutation ImportPosSetup(${SCOPE_VARS}, $input: ImportPosSetupInput!) {
    importPosSetup(${SCOPE_ARGS}, input: $input) { sheets { name created updated archived } }
  }`,

  savePosCategory: `mutation SavePosCategory(${SCOPE_VARS}, $name: String!, $categoryId: String, $sortOrder: Int) {
    savePosCategory(${SCOPE_ARGS}, name: $name, categoryId: $categoryId, sortOrder: $sortOrder) { ${CATEGORY} }
  }`,

  setPosCategoryArchived: `mutation SetPosCategoryArchived(${SCOPE_VARS}, $categoryId: String!, $archived: Boolean!) {
    setPosCategoryArchived(${SCOPE_ARGS}, categoryId: $categoryId, archived: $archived) { ${CATEGORY} }
  }`,

  // ── order types (the Items tab) ────────────────────────────────────────────

  savePosOrderTypeOption: `mutation SavePosOrderTypeOption(${SCOPE_VARS}, $name: String!, $orderTypeId: String, $sortOrder: Int) {
    savePosOrderTypeOption(${SCOPE_ARGS}, name: $name, orderTypeId: $orderTypeId, sortOrder: $sortOrder) { ${ORDER_TYPE_OPTION} }
  }`,

  setPosOrderTypeOptionArchived: `mutation SetPosOrderTypeOptionArchived(${SCOPE_VARS}, $orderTypeId: String!, $archived: Boolean!) {
    setPosOrderTypeOptionArchived(${SCOPE_ARGS}, orderTypeId: $orderTypeId, archived: $archived) { ${ORDER_TYPE_OPTION} }
  }`,

  setPosDefaultOrderType: `mutation SetPosDefaultOrderType(${SCOPE_VARS}, $orderTypeId: String) {
    setPosDefaultOrderType(${SCOPE_ARGS}, orderTypeId: $orderTypeId) { ${ORDER_TYPE_OPTION} }
  }`,

  // ── customers ─────────────────────────────────────────────────────────────

  /** The customer picker: CRM contacts (#252). Blank `search`: the ones used here lately. */
  posContacts: `query PosContacts(${SCOPE_VARS}, $search: String) {
    posContacts(${SCOPE_ARGS}, search: $search) { contactId name entries { ${CONTACT_ENTRY} } }
  }`,

  posContactDuplicates: `query PosContactDuplicates(${SCOPE_VARS}, $input: AddPosContactInput!) {
    posContactDuplicates(${SCOPE_ARGS}, input: $input) { contactId name reasons entries { ${CONTACT_ENTRY} } }
  }`,

  addPosContact: `mutation AddPosContact(${SCOPE_VARS}, $input: AddPosContactInput!) {
    addPosContact(${SCOPE_ARGS}, input: $input) { ${CONTACT_ENTRY} }
  }`,

  // ── settings ──────────────────────────────────────────────────────────────

  posSettings: `query PosSettings(${SCOPE_VARS}) {
    posSettings(${SCOPE_ARGS}) { ${SETTINGS} }
  }`,

  savePosSettings: `mutation SavePosSettings(${SCOPE_VARS}, $keymap: String) {
    savePosSettings(${SCOPE_ARGS}, keymap: $keymap) { ${SETTINGS} }
  }`,

  savePosReferenceOptions: `mutation SavePosReferenceOptions(${SCOPE_VARS}, $options: [String!]!, $defaultReference: String) {
    savePosReferenceOptions(${SCOPE_ARGS}, options: $options, defaultReference: $defaultReference) { ${SETTINGS} }
  }`,
  /** The store's order sounds (issue #68), `PosAlertTones` as JSON text. */
  savePosAlertTones: `mutation SavePosAlertTones(${SCOPE_VARS}, $tones: String!) {
    savePosAlertTones(${SCOPE_ARGS}, tones: $tones) { ${SETTINGS} }
  }`,
  /** The viewer's own order sounds and the store's. */
  posMyAlertTones: `query PosMyAlertTones(${SCOPE_VARS}) {
    posMyAlertTones(${SCOPE_ARGS}) { store mine }
  }`,
  /** The viewer's own order sounds; `tones` null follows the store's again. */
  savePosMyAlertTones: `mutation SavePosMyAlertTones(${SCOPE_VARS}, $tones: String) {
    savePosMyAlertTones(${SCOPE_ARGS}, tones: $tones) { store mine }
  }`,

  // ── orders: reading ───────────────────────────────────────────────────────

  /**
   * The Orders list. `tab` is the status: all, paid, pending, unpaid, change_owed or cancelled.
   * `fromDay`..`toDay`: the store's days (both or neither; neither is every date). `crmContactId`: one CRM contact's.
   */
  posOrders: `query PosOrders(${SCOPE_VARS}, $tab: String!, $search: String, $crmContactId: String, $fromDay: String, $toDay: String) {
    posOrders(${SCOPE_ARGS}, tab: $tab, search: $search, crmContactId: $crmContactId, fromDay: $fromDay, toDay: $toDay) { ${ORDER_SUMMARY} }
  }`,

  posOrder: `query PosOrder(${SCOPE_VARS}, $orderId: String!) {
    posOrder(${SCOPE_ARGS}, orderId: $orderId) { ${ORDER} }
  }`,

  // ── orders: selling ───────────────────────────────────────────────────────

  createPosOrder: `mutation CreatePosOrder(${SCOPE_VARS}, $label: String) {
    createPosOrder(${SCOPE_ARGS}, label: $label) { ${ORDER} }
  }`,

  addPosOrderLine: `mutation AddPosOrderLine(${SCOPE_VARS}, ${ORDER_VARS}, $itemId: String!, $variantId: String, $quantity: Int!) {
    addPosOrderLine(${SCOPE_ARGS}, ${ORDER_ARGS}, itemId: $itemId, variantId: $variantId, quantity: $quantity) { ${ORDER} }
  }`,

  updatePosOrderLine: `mutation UpdatePosOrderLine(${SCOPE_VARS}, ${ORDER_VARS}, $lineId: String!, $quantity: Int, $note: String) {
    updatePosOrderLine(${SCOPE_ARGS}, ${ORDER_ARGS}, lineId: $lineId, quantity: $quantity, note: $note) { ${ORDER} }
  }`,

  removePosOrderLine: `mutation RemovePosOrderLine(${SCOPE_VARS}, ${ORDER_VARS}, $lineId: String!) {
    removePosOrderLine(${SCOPE_ARGS}, ${ORDER_ARGS}, lineId: $lineId) { ${ORDER} }
  }`,

  refreshPosOrderLine: `mutation RefreshPosOrderLine(${SCOPE_VARS}, ${ORDER_VARS}, $lineId: String!) {
    refreshPosOrderLine(${SCOPE_ARGS}, ${ORDER_ARGS}, lineId: $lineId) { ${ORDER} }
  }`,

  setPosOrderCustomer: `mutation SetPosOrderCustomer(${SCOPE_VARS}, ${ORDER_VARS}, $crmContactId: String, $crmCompanyId: String, $crmDetailId: String, $name: String, $contact: String) {
    setPosOrderCustomer(${SCOPE_ARGS}, ${ORDER_ARGS}, crmContactId: $crmContactId, crmCompanyId: $crmCompanyId, crmDetailId: $crmDetailId, name: $name, contact: $contact) { ${ORDER} }
  }`,

  setPosOrderLabel: `mutation SetPosOrderLabel(${SCOPE_VARS}, ${ORDER_VARS}, $label: String) {
    setPosOrderLabel(${SCOPE_ARGS}, ${ORDER_ARGS}, label: $label) { ${ORDER} }
  }`,

  setPosOrderType: `mutation SetPosOrderType(${SCOPE_VARS}, ${ORDER_VARS}, $orderTypeId: String) {
    setPosOrderType(${SCOPE_ARGS}, ${ORDER_ARGS}, orderTypeId: $orderTypeId) { ${ORDER} }
  }`,

  holdPosOrder: `mutation HoldPosOrder(${SCOPE_VARS}, ${ORDER_VARS}, $label: String) {
    holdPosOrder(${SCOPE_ARGS}, ${ORDER_ARGS}, label: $label) { ${ORDER} }
  }`,

  payPosOrder: `mutation PayPosOrder(${SCOPE_VARS}, ${ORDER_VARS}, $input: PayPosOrderInput!) {
    payPosOrder(${SCOPE_ARGS}, ${ORDER_ARGS}, input: $input) { ${ORDER} }
  }`,

  payLaterPosOrder: `mutation PayLaterPosOrder(${SCOPE_VARS}, ${ORDER_VARS}) {
    payLaterPosOrder(${SCOPE_ARGS}, ${ORDER_ARGS}) { ${ORDER} }
  }`,

  cancelPosOrder: `mutation CancelPosOrder(${SCOPE_VARS}, ${ORDER_VARS}, $reason: String) {
    cancelPosOrder(${SCOPE_ARGS}, ${ORDER_ARGS}, reason: $reason) { ${ORDER} }
  }`,

  settlePosChangeOwed: `mutation SettlePosChangeOwed(${SCOPE_VARS}, ${ORDER_VARS}, $settlement: String!) {
    settlePosChangeOwed(${SCOPE_ARGS}, ${ORDER_ARGS}, settlement: $settlement) { ${ORDER} }
  }`,

  // ── discounts ─────────────────────────────────────────────────────────────

  setPosLineDiscount: `mutation SetPosLineDiscount(${SCOPE_VARS}, ${ORDER_VARS}, $lineId: String!, $discount: PosDiscountInput) {
    setPosLineDiscount(${SCOPE_ARGS}, ${ORDER_ARGS}, lineId: $lineId, discount: $discount) { ${ORDER} }
  }`,

  setPosOrderDiscount: `mutation SetPosOrderDiscount(${SCOPE_VARS}, ${ORDER_VARS}, $discount: PosDiscountInput) {
    setPosOrderDiscount(${SCOPE_ARGS}, ${ORDER_ARGS}, discount: $discount) { ${ORDER} }
  }`,

  // ── refunds and voids ─────────────────────────────────────────────────────

  refundPosOrder: `mutation RefundPosOrder(${SCOPE_VARS}, $orderId: String!, $input: RefundPosOrderInput!) {
    refundPosOrder(${SCOPE_ARGS}, orderId: $orderId, input: $input) { ${ORDER} }
  }`,

  voidPosOrder: `mutation VoidPosOrder(${SCOPE_VARS}, ${ORDER_VARS}, $reason: String!) {
    voidPosOrder(${SCOPE_ARGS}, ${ORDER_ARGS}, reason: $reason) { ${ORDER} }
  }`,

  // ── reports ───────────────────────────────────────────────────────────────

  posReport: `query PosReport(${SCOPE_VARS}, $fromDay: String!, $toDay: String!) {
    posReport(${SCOPE_ARGS}, fromDay: $fromDay, toDay: $toDay) {
      fromDay toDay timeZone summary { ${SUMMARY} } previous { ${SUMMARY} } previousFromDay previousToDay granularity
      zeroDays { ${ZERO_DAYS} } previousZeroDays { ${ZERO_DAYS} }
      series { key orders sales refunds } previousSeries { key orders sales refunds }
      byItem { ${BREAKDOWN} } byCategory { ${BREAKDOWN} } byStaff { ${BREAKDOWN} }
      byHour { hour orders sales } unpaid { ${OWED} } changeOwed { ${OWED} } truncated
    }
  }`,

  // ── live ──────────────────────────────────────────────────────────────────

  posEvents: `subscription PosEvents(${SCOPE_VARS}) {
    posEvents(${SCOPE_ARGS}) { kind orderId actorId }
  }`,
} as const;
