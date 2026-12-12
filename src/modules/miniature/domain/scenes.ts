/**
 * The miniature dealership (D-092): each command the DMS ran becomes one scene that the little
 * figures act out. Pure: the feed query hands over a site's audit rows and the events of the same
 * transactions; this file picks the scene, the figure who plays it, the car, the amount and the
 * downstream effects (entries, invoices, cash) the counters add up.
 */

export const SLOTS = [
  "SALESPERSON",
  "SALES_MANAGER",
  "SERVICE_ADVISOR",
  "SERVICE_MANAGER",
  "TECHNICIAN",
  "PARTS_ADVISOR",
  "PARTS_MANAGER",
  "ACCOUNTANT",
  "DEALER_PRINCIPAL",
] as const;
export type Slot = (typeof SLOTS)[number];

export const SCENE_KINDS = [
  "WALK_IN",
  "QUOTE",
  "APPROVAL",
  "ORDER_SIGNED",
  "ORDER_INVOICED",
  "DELIVERY",
  "FACTORY_ORDER",
  "FACTORY_SHIPPED",
  "TRUCK_ARRIVAL",
  "VO_INTAKE",
  "VO_COST",
  "APPOINTMENT",
  "CHECK_IN",
  "CLOCK_ON",
  "CLOCK_OFF",
  "JOB_DONE",
  "JOB_DECIDED",
  "PART_TO_JOB",
  "QC_READY",
  "RO_INVOICED",
  "RO_CLOSED",
  "COUNTER_OPEN",
  "COUNTER_SALE",
  "PO_SENT",
  "GOODS_IN",
  "TRANSFER",
  "CYCLE_COUNT",
  "SUPPLIER_INVOICE",
  "PAYMENT_IN",
  "PAYMENT_OUT",
  "LETTERING",
  "JOURNAL",
  "WARRANTY",
  "PERIOD_LOCK",
  "DAY_END",
  "GENERIC",
] as const;
export type SceneKind = (typeof SCENE_KINDS)[number];

/** One member of the site's staff, standing at the home spot of their job. */
export interface CastMember {
  id: string;
  name: string;
  slot: Slot;
  /** Rank among the holders of the same job (desk, bay). */
  index: number;
}

export interface FeedAudit {
  id: string;
  at: string;
  txId: string | null;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface FeedEvent {
  id: string;
  txId: string | null;
  type: string;
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}

/** The records a scene needs to pick the right figure, customer and car. */
export interface FeedRefs {
  ros: Record<string, { number: string; advisorId: string | null; vehicleId: string; customerId: string | null; internal: boolean }>;
  /** Leads, quotes and sales orders by id. */
  deals: Record<string, { number: string; salespersonId: string | null; vehicleId: string | null; customerId: string | null }>;
  counterSales: Record<string, { number: string; customerId: string }>;
  vehicles: Record<string, SceneVehicle>;
}

export interface SceneVehicle {
  id: string;
  label: string;
  colour: string | null;
  /** NONE = a customer's car. */
  stockType: "VN" | "VO" | "NONE";
}

/** What one command wrote downstream: the counters under the model add these up. */
export interface SceneEffects {
  entries: number;
  invoices: number;
  cashInCents: number;
  cashOutCents: number;
  carsSold: number;
  carsDelivered: number;
  rosInvoiced: number;
  partsSoldCents: number;
}

export interface Scene {
  /** The transaction id, or the audit row id when the row predates `txId` (D-090). */
  id: string;
  txId: string | null;
  at: string;
  kind: SceneKind;
  /** Audit action or event type, for the label (`activity` messages). */
  code: string;
  slot: Slot;
  /** Cast member id of the figure who plays the scene. */
  actor: string;
  /** A second figure (the parts person handing over a part). */
  helper: string | null;
  customer: string | null;
  vehicle: SceneVehicle | null;
  /** The customer's car taken in part-exchange when the order is signed. */
  tradeIn: SceneVehicle | null;
  /** An internal repair order (a used car being prepared): no customer comes. */
  internal: boolean;
  roId: string | null;
  entity: { type: string; id: string };
  number: string | null;
  amountCents: number | null;
  /** Kind-specific detail: transfer target, approval outcome, hours clocked. */
  detail: string | null;
  effects: SceneEffects;
  /** Where the record lives; the query drops it when the viewer cannot open it. */
  link: { resource: string; href: string } | null;
  /** Minute of the day when the log knows it (clocking), else set by `scheduleDay`. */
  minute: number | null;
}

interface Rule {
  kind: SceneKind;
  rank: number;
  slot: Slot;
  /** Rides along a bigger command; on its own (no `txId` to group by) it is not shown. */
  rider?: boolean;
}

const r = (kind: SceneKind, rank: number, slot: Slot, rider?: boolean): Rule => ({ kind, rank, slot, rider });

/** Audit action → scene. The highest rank in a transaction drives the scene. */
export const RULES: Record<string, Rule> = {
  "period.lock": r("PERIOD_LOCK", 100, "ACCOUNTANT"),
  "period.reopen": r("GENERIC", 60, "ACCOUNTANT"),
  "order.deliver": r("DELIVERY", 95, "SALESPERSON"),
  "order.invoice": r("ORDER_INVOICED", 95, "SALES_MANAGER"),
  "order.confirm": r("ORDER_SIGNED", 95, "SALESPERSON"),
  "order.cancel": r("GENERIC", 90, "SALES_MANAGER"),
  "repair_order.check_in": r("CHECK_IN", 90, "SERVICE_ADVISOR"),
  "repair_order.invoice": r("RO_INVOICED", 90, "SERVICE_ADVISOR"),
  "repair_order.close": r("RO_CLOSED", 88, "SERVICE_ADVISOR"),
  "counter_sale.invoice": r("COUNTER_SALE", 90, "PARTS_ADVISOR"),
  "vehicle.receive": r("TRUCK_ARRIVAL", 88, "SALES_MANAGER"),
  "purchase_order.receive": r("GOODS_IN", 88, "PARTS_MANAGER"),
  "stock.transfer": r("TRANSFER", 85, "PARTS_MANAGER"),
  "vo.purchase": r("VO_INTAKE", 85, "SALES_MANAGER"),
  "factory_order.place": r("FACTORY_ORDER", 80, "SALES_MANAGER"),
  "factory_order.ship": r("FACTORY_SHIPPED", 80, "SALES_MANAGER"),
  "factory_order.delay": r("GENERIC", 50, "SALES_MANAGER"),
  "factory_order.register": r("GENERIC", 40, "SALES_MANAGER"),
  "repair_order.qc_pass": r("QC_READY", 80, "SERVICE_MANAGER"),
  "clocking.on": r("CLOCK_ON", 80, "TECHNICIAN"),
  "clocking.off": r("CLOCK_OFF", 80, "TECHNICIAN"),
  "warranty_claim.submit": r("WARRANTY", 75, "SERVICE_MANAGER"),
  "warranty_claim.accepted": r("WARRANTY", 75, "SERVICE_MANAGER"),
  "warranty_claim.rejected": r("WARRANTY", 75, "SERVICE_MANAGER"),
  "warranty_claim.paid": r("WARRANTY", 75, "ACCOUNTANT"),
  "quote.create": r("QUOTE", 75, "SALESPERSON"),
  "quote.pending_approval": r("APPROVAL", 74, "SALESPERSON"),
  "quote.sent": r("QUOTE", 70, "SALESPERSON"),
  "quote.draft": r("APPROVAL", 70, "SALES_MANAGER"),
  "quote.update": r("QUOTE", 60, "SALESPERSON"),
  "quote.declined": r("GENERIC", 60, "SALESPERSON"),
  "quote.expired": r("GENERIC", 30, "SALESPERSON"),
  "lead.create": r("WALK_IN", 70, "SALESPERSON"),
  // A website enquiry (D-096): nobody walks in, the lead's salesperson picks it up at the desk.
  "web_enquiry.receive": r("GENERIC", 72, "SALESPERSON"),
  "customer.create": r("WALK_IN", 50, "SALESPERSON"),
  "lead.stage": r("GENERIC", 40, "SALESPERSON", true),
  "repair_order.complete_job": r("JOB_DONE", 70, "TECHNICIAN"),
  "repair_order.approve_job": r("JOB_DECIDED", 70, "SERVICE_ADVISOR"),
  "repair_order.decline_job": r("JOB_DECIDED", 70, "SERVICE_ADVISOR"),
  "appointment.book": r("APPOINTMENT", 70, "SERVICE_ADVISOR"),
  "appointment.no_show": r("GENERIC", 50, "SERVICE_ADVISOR"),
  "purchase_order.send": r("PO_SENT", 70, "PARTS_MANAGER"),
  "supplier_invoice.record": r("SUPPLIER_INVOICE", 70, "ACCOUNTANT"),
  "supplier_invoice.approve": r("SUPPLIER_INVOICE", 65, "PARTS_MANAGER"),
  "supplier_invoice.reject": r("SUPPLIER_INVOICE", 65, "PARTS_MANAGER"),
  "supplier_invoice.pay": r("PAYMENT_OUT", 70, "ACCOUNTANT"),
  "payment.run": r("PAYMENT_OUT", 72, "ACCOUNTANT"),
  "repair_order.add_part": r("PART_TO_JOB", 65, "TECHNICIAN"),
  "counter_sale.confirm": r("COUNTER_OPEN", 62, "PARTS_ADVISOR"),
  "counter_sale.create": r("COUNTER_OPEN", 60, "PARTS_ADVISOR"),
  "counter_sale.add_line": r("COUNTER_OPEN", 40, "PARTS_ADVISOR", true),
  "counter_sale.cancel": r("GENERIC", 50, "PARTS_ADVISOR"),
  "cycle_count.create": r("CYCLE_COUNT", 60, "PARTS_MANAGER"),
  "cycle_count.record": r("CYCLE_COUNT", 60, "PARTS_MANAGER"),
  "cycle_count.post": r("CYCLE_COUNT", 60, "PARTS_MANAGER"),
  "cycle_count.cancel": r("CYCLE_COUNT", 50, "PARTS_MANAGER"),
  "journal_entry.post": r("JOURNAL", 60, "ACCOUNTANT"),
  "journal_entry.reverse": r("JOURNAL", 60, "ACCOUNTANT"),
  "invoice.credit": r("JOURNAL", 55, "ACCOUNTANT"),
  "vehicle.cost": r("VO_COST", 55, "SALES_MANAGER"),
  "payment.record": r("PAYMENT_IN", 50, "ACCOUNTANT", true),
  "lettering.letter": r("LETTERING", 45, "ACCOUNTANT"),
  "lettering.unletter": r("LETTERING", 45, "ACCOUNTANT"),
  "payment.allocate": r("LETTERING", 40, "ACCOUNTANT", true),
  "vehicle.reserve": r("GENERIC", 35, "SALESPERSON", true),
  "purchase_order.suggest": r("GENERIC", 30, "PARTS_MANAGER"),
  "purchase_order.create": r("GENERIC", 30, "PARTS_MANAGER"),
  "purchase_order.cancel": r("GENERIC", 30, "PARTS_MANAGER"),
  "purchase_order.close": r("GENERIC", 30, "PARTS_MANAGER"),
  "purchase_order.add_line": r("GENERIC", 20, "PARTS_MANAGER", true),
  "repair_order.add_job": r("GENERIC", 30, "SERVICE_ADVISOR", true),
  "repair_order.add_labour": r("GENERIC", 25, "SERVICE_ADVISOR", true),
  "repair_order.add_sublet": r("GENERIC", 25, "SERVICE_ADVISOR", true),
  "repair_order.reopen_job": r("GENERIC", 40, "SERVICE_MANAGER"),
  "repair_order.cancel": r("GENERIC", 50, "SERVICE_ADVISOR"),
  "repair_order.payment": r("PAYMENT_IN", 45, "SERVICE_ADVISOR"),
  "invoice.issue": r("GENERIC", 20, "ACCOUNTANT", true),
  "invoice.create": r("GENERIC", 15, "ACCOUNTANT", true),
  "vehicle.status": r("GENERIC", 10, "SALES_MANAGER", true),
  "vehicle.patch": r("GENERIC", 10, "SALES_MANAGER", true),
  "vehicle.create": r("GENERIC", 10, "SALES_MANAGER", true),
  "vehicle.update": r("GENERIC", 10, "SALES_MANAGER", true),
  "reservation.converted": r("GENERIC", 10, "SALESPERSON", true),
  "reservation.expired": r("GENERIC", 10, "SALESPERSON", true),
  "reservation.released": r("GENERIC", 10, "SALESPERSON", true),
  "customer.update": r("GENERIC", 10, "SALESPERSON", true),
  "customer.contact.add": r("GENERIC", 10, "SALESPERSON", true),
};

/** Set-up and back-office rows that are not something the dealership does. */
const IGNORED = /^(training_|role\.|user\.|accounting\.install|clock\.|simulation\.|technician\.|stock\.levels|part\.|labour_operation\.|account\.|account_mapping\.|discount\.|supplier\.create$|view$|edit$)/;

export const isShownAction = (action: string) => !IGNORED.test(action);

/** Who stands in when a site has nobody in the job (Rennes has no parts advisor). */
const FALLBACK: Record<Slot, Slot[]> = {
  SALESPERSON: ["SALESPERSON", "SALES_MANAGER"],
  SALES_MANAGER: ["SALES_MANAGER", "DEALER_PRINCIPAL", "SALESPERSON"],
  SERVICE_ADVISOR: ["SERVICE_ADVISOR", "SERVICE_MANAGER"],
  SERVICE_MANAGER: ["SERVICE_MANAGER", "SERVICE_ADVISOR"],
  TECHNICIAN: ["TECHNICIAN", "SERVICE_MANAGER"],
  PARTS_ADVISOR: ["PARTS_ADVISOR", "PARTS_MANAGER"],
  PARTS_MANAGER: ["PARTS_MANAGER", "PARTS_ADVISOR"],
  ACCOUNTANT: ["ACCOUNTANT", "DEALER_PRINCIPAL"],
  DEALER_PRINCIPAL: ["DEALER_PRINCIPAL", "ACCOUNTANT"],
};

/**
 * The figure who plays a job: the person the record names (the RO's advisor, the clocking's
 * technician), else the row's user when they hold that very job, else the first holder of the job
 * or of its stand-in. The simulator acts as managers, so the row's user alone would be misleading.
 */
export function pickFigure(cast: CastMember[], slot: Slot, named: string | null | undefined, rowUserId: string | null): { slot: Slot; id: string } {
  const byNamed = named ? cast.find((c) => c.id === named) : undefined;
  if (byNamed) return { slot: byNamed.slot, id: byNamed.id };
  const byRow = rowUserId ? cast.find((c) => c.id === rowUserId && c.slot === slot) : undefined;
  if (byRow) return { slot, id: byRow.id };
  for (const s of FALLBACK[slot]) {
    const holder = cast.filter((c) => c.slot === s).sort((a, b) => a.index - b.index)[0];
    if (holder) return { slot: s, id: holder.id };
  }
  return { slot, id: `ghost:${slot}` };
}

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** "09:33" → 573. */
export function minuteOf(at: unknown): number | null {
  const m = typeof at === "string" ? /^(\d{1,2}):(\d{2})$/.exec(at) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export const NO_EFFECTS: SceneEffects = { entries: 0, invoices: 0, cashInCents: 0, cashOutCents: 0, carsSold: 0, carsDelivered: 0, rosInvoiced: 0, partsSoldCents: 0 };

/** Downstream effects from the events of the command, or from the row alone when there are none. */
export function effectsOf(events: FeedEvent[], primary: FeedAudit): SceneEffects {
  const e = { ...NO_EFFECTS };
  for (const ev of events) {
    const p = ev.payload;
    if (ev.type === "JournalEntryPosted") e.entries++;
    else if (ev.type === "InvoiceIssued" && p.kind !== "CREDIT_NOTE") e.invoices++;
    else if (ev.type === "PaymentRecorded") {
      if (p.direction === "OUT") e.cashOutCents += num(p.amountCents) ?? 0;
      else e.cashInCents += num(p.amountCents) ?? 0;
    } else if (ev.type === "SalesOrderConfirmed") e.carsSold++;
    else if (ev.type === "SalesOrderDelivered") e.carsDelivered++;
    else if (ev.type === "RepairOrderInvoiced") e.rosInvoiced++;
    else if (ev.type === "CounterSaleInvoiced") e.partsSoldCents += num(p.revenueCents) ?? 0;
  }
  if (events.length === 0) {
    if (primary.action === "order.confirm") e.carsSold = 1;
    if (primary.action === "order.deliver") e.carsDelivered = 1;
    if (primary.action === "repair_order.invoice") e.rosInvoiced = 1;
  }
  return e;
}

const EVENT_AMOUNTS: [string, string][] = [
  ["SalesOrderInvoiced", "totalInclVatCents"],
  ["SalesOrderConfirmed", "totalInclVatCents"],
  ["QuoteCreated", "totalInclVatCents"],
  ["CounterSaleInvoiced", "revenueCents"],
  ["GoodsReceived", "valueCents"],
  ["VoPurchased", "priceCents"],
  ["VehicleReceived", "costCents"],
  ["WarrantyClaimsPaid", "amountCents"],
  ["WarrantyClaimDecided", "claimedCents"],
  ["VehicleCostAdded", "amountCents"],
];

export function amountOf(primary: FeedAudit, events: FeedEvent[]): number | null {
  for (const [type, field] of EVENT_AMOUNTS) {
    const ev = events.find((e) => e.type === type);
    const v = ev ? num(ev.payload[field]) : null;
    if (v !== null) return v;
  }
  const invoiced = events.filter((e) => e.type === "InvoiceIssued" && e.payload.kind !== "CREDIT_NOTE");
  if (invoiced.length) return invoiced.reduce((s, e) => s + (num(e.payload.totalInclVatCents) ?? 0), 0);
  const paid = events.find((e) => e.type === "PaymentRecorded");
  if (paid) return num(paid.payload.amountCents);
  const a = primary.after ?? {};
  for (const f of ["totalInclVatCents", "valueCents", "priceCents", "amountCents", "costCents"]) {
    const v = num(a[f]);
    if (v) return v;
  }
  return null;
}

/** The record page, and the resource the viewer needs to open it. */
export function linkOf(entityType: string, id: string, roId: string | null): Scene["link"] {
  if (roId) return { resource: "workshop.repair_order", href: `/workshop/repair-orders/${roId}` };
  switch (entityType) {
    case "SalesOrder":
      return { resource: "sales.order", href: `/sales/orders/${id}` };
    case "Quote":
      return { resource: "sales.quote", href: `/sales/quotes/${id}` };
    case "Lead":
      return { resource: "sales.lead", href: `/sales/leads/${id}` };
    case "CounterSale":
      return { resource: "parts.counter_sale", href: `/parts/counter/${id}` };
    case "PurchaseOrder":
      return { resource: "parts.purchase_order", href: `/parts/purchasing/${id}` };
    case "SupplierInvoice":
      return { resource: "parts.purchase_order", href: `/parts/purchasing/invoices/${id}` };
    case "StockTransfer":
      return { resource: "parts.stock", href: `/parts/stock/transfers/${id}` };
    case "CycleCount":
      return { resource: "parts.inventory", href: `/parts/inventory/${id}` };
    case "Payment":
      return { resource: "accounting.payment", href: `/accounting/payments/${id}` };
    case "Invoice":
      return { resource: "accounting.invoice", href: `/accounting/invoices/${id}` };
    case "JournalEntry":
      return { resource: "accounting.entry", href: `/accounting/entries/${id}` };
    case "Customer":
      return { resource: "customer", href: `/customers/${id}` };
    case "Vehicle":
      return { resource: "vehicle", href: `/vehicles/${id}` };
    default:
      return null;
  }
}

/** One transaction of the feed: its audit rows (in order) and its events. */
export interface FeedGroup {
  key: string;
  txId: string | null;
  audits: FeedAudit[];
  events: FeedEvent[];
}

/** Group a site's rows by transaction; rows without `txId` each stand alone (D-090). */
export function groupFeed(audits: FeedAudit[], events: FeedEvent[]): FeedGroup[] {
  const groups = new Map<string, FeedGroup>();
  for (const a of audits) {
    const key = a.txId ?? `a:${a.id}`;
    const g = groups.get(key) ?? { key, txId: a.txId, audits: [], events: [] };
    g.audits.push(a);
    groups.set(key, g);
  }
  for (const e of events) {
    if (!e.txId) continue;
    groups.get(e.txId)?.events.push(e);
  }
  return [...groups.values()];
}

/** The row that drives the scene: the highest-ranked action, the earliest on a tie. */
export function primaryOf(audits: FeedAudit[]): FeedAudit | null {
  let best: FeedAudit | null = null;
  let bestRank = -1;
  for (const a of audits) {
    if (!isShownAction(a.action)) continue;
    const rank = RULES[a.action]?.rank ?? 1;
    if (rank > bestRank) {
      best = a;
      bestRank = rank;
    }
  }
  return best;
}

/** Turn one transaction into a scene, or null when nothing in it is worth acting. */
export function toScene(group: FeedGroup, refs: FeedRefs, cast: CastMember[]): Scene | null {
  const primary = primaryOf(group.audits);
  if (!primary) return null;
  const rule = RULES[primary.action] ?? r("GENERIC", 1, cast.find((c) => c.id === primary.userId)?.slot ?? "SERVICE_ADVISOR");
  if (!group.txId && rule.rider) return null;

  const after = primary.after ?? {};
  const before = primary.before ?? {};
  const ev = (type: string) => group.events.find((e) => e.type === type)?.payload;
  let kind = rule.kind;
  let detail: string | null = null;

  if (primary.action === "quote.sent" && before.status === "PENDING_APPROVAL") {
    kind = "APPROVAL";
    detail = "approved";
  } else if (primary.action === "quote.draft") detail = "rejected";
  else if (primary.action === "quote.pending_approval") detail = "asked";
  else if (primary.action === "payment.record" && after.direction === "OUT") kind = "PAYMENT_OUT";
  else if (primary.action === "repair_order.decline_job") detail = "declined";
  else if (primary.action === "repair_order.approve_job") detail = "approved";
  else if (primary.action === "stock.transfer") detail = str(after.to);
  else if (primary.action === "clocking.off") detail = num(after.centiHours)?.toString() ?? null;
  else if (primary.action.startsWith("warranty_claim.")) detail = primary.action.slice("warranty_claim.".length);

  const ro = primary.entityType === "RepairOrder" ? refs.ros[primary.entityId] : undefined;
  const roId = ro ? primary.entityId : null;
  const deal = refs.deals[primary.entityId];
  const counter = primary.entityType === "CounterSale" ? refs.counterSales[primary.entityId] : undefined;

  // The person the record names plays the scene.
  let slot = rule.slot;
  let named: string | null = null;
  if (slot === "TECHNICIAN") named = str(after.technicianId) ?? str(ev("ClockedOff")?.technicianId);
  else if (slot === "SERVICE_ADVISOR" && ro) named = ro.advisorId;
  else if (slot === "SALESPERSON") named = deal?.salespersonId ?? null;
  let helper: string | null = null;
  if (kind === "APPROVAL" && detail !== "asked") {
    // The approver walks to the salesperson's desk.
    slot = "SALES_MANAGER";
    named = primary.userId;
    helper = pickFigure(cast, "SALESPERSON", deal?.salespersonId, null).id;
  } else if (kind === "APPROVAL") helper = pickFigure(cast, "SALES_MANAGER", null, null).id;
  else if (kind === "PART_TO_JOB") helper = pickFigure(cast, "PARTS_ADVISOR", null, null).id;
  const figure = pickFigure(cast, slot, named, primary.userId);

  // A trade-in bought in the same command drives into the used-car lot.
  const tradeInRow = primary.action === "order.confirm" ? group.audits.find((a) => a.action === "vo.purchase") : undefined;
  const tradeIn = tradeInRow ? refs.vehicles[tradeInRow.entityId] ?? null : null;

  const vehicleId =
    (ro?.vehicleId ?? deal?.vehicleId ?? (primary.entityType === "Vehicle" ? primary.entityId : null)) ??
    str(ev("SalesOrderConfirmed")?.vehicleId) ??
    str(ev("AppointmentBooked")?.vehicleId) ??
    null;
  const customer =
    ro?.customerId ?? deal?.customerId ?? counter?.customerId ?? str(after.customerId) ?? str(ev("InvoiceIssued")?.customerId) ?? str(ev("PaymentRecorded")?.customerId) ?? null;

  const number =
    str(after.number) ??
    ro?.number ??
    deal?.number ??
    counter?.number ??
    str(after.purchase) ??
    str(after.receipt) ??
    str(after.payment) ??
    str(after.invoice) ??
    str(group.events.find((e) => typeof e.payload.number === "string")?.payload.number) ??
    null;

  return {
    id: group.key,
    txId: group.txId,
    at: primary.at,
    kind,
    code: primary.action,
    slot: figure.slot,
    actor: figure.id,
    helper: helper === figure.id ? null : helper,
    customer,
    vehicle: vehicleId ? refs.vehicles[vehicleId] ?? null : null,
    tradeIn,
    internal: ro?.internal ?? false,
    roId,
    entity: { type: primary.entityType, id: primary.entityId },
    number,
    amountCents: amountOf(primary, group.events),
    detail,
    effects: effectsOf(group.events, primary),
    link: linkOf(primary.entityType, primary.entityId, roId),
    minute: kind === "CLOCK_ON" || kind === "CLOCK_OFF" ? minuteOf(after.at) : null,
  };
}

/** The end of a business day: dusk, lights on, shutters down. */
export function dayEndScene(eventId: string, at: string): Scene {
  return {
    id: `day:${eventId}`,
    txId: null,
    at,
    kind: "DAY_END",
    code: "BusinessDayAdvanced",
    slot: "DEALER_PRINCIPAL",
    actor: "",
    helper: null,
    customer: null,
    vehicle: null,
    tradeIn: null,
    internal: false,
    roId: null,
    entity: { type: "BusinessClock", id: "1" },
    number: null,
    amountCents: null,
    detail: null,
    effects: { ...NO_EFFECTS },
    link: null,
    minute: null,
  };
}

/** Every transaction of the feed, in the order the DMS wrote them, as scenes. */
export function toScenes(audits: FeedAudit[], events: FeedEvent[], refs: FeedRefs, cast: CastMember[]): Scene[] {
  const sorted = [...audits].sort((a, b) => (a.at === b.at ? a.id.localeCompare(b.id) : a.at < b.at ? -1 : 1));
  return groupFeed(sorted, events)
    .map((g) => toScene(g, refs, cast))
    .filter((s): s is Scene => !!s);
}
