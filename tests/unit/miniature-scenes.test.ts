import { describe, expect, it } from "vitest";
import {
  RULES,
  isShownAction,
  pickFigure,
  primaryOf,
  toScenes,
  type CastMember,
  type FeedAudit,
  type FeedEvent,
  type FeedRefs,
} from "@/modules/miniature/domain/scenes";

const cast: CastMember[] = [
  { id: "sales1", name: "Sam", slot: "SALESPERSON", index: 0 },
  { id: "sales2", name: "Sue", slot: "SALESPERSON", index: 1 },
  { id: "salesMgr", name: "Max", slot: "SALES_MANAGER", index: 0 },
  { id: "advisor", name: "Ada", slot: "SERVICE_ADVISOR", index: 0 },
  { id: "serviceMgr", name: "Sol", slot: "SERVICE_MANAGER", index: 0 },
  { id: "tech1", name: "Tom", slot: "TECHNICIAN", index: 0 },
  { id: "tech2", name: "Tia", slot: "TECHNICIAN", index: 1 },
  { id: "partsMgr", name: "Pat", slot: "PARTS_MANAGER", index: 0 },
  { id: "accountant", name: "Acc", slot: "ACCOUNTANT", index: 0 },
];

const refs: FeedRefs = {
  ros: { ro1: { number: "NTE-OR-2026-000001", advisorId: "advisor", vehicleId: "car1", customerId: "cust1", internal: false } },
  deals: {
    order1: { number: "NTE-BC-2026-000001", salespersonId: "sales2", vehicleId: "vn1", customerId: "cust2" },
    quote1: { number: "NTE-DV-2026-000001", salespersonId: "sales2", vehicleId: "vn1", customerId: "cust2" },
  },
  counterSales: {},
  vehicles: {
    car1: { id: "car1", label: "Clio", colour: "Rouge", stockType: "NONE" },
    vn1: { id: "vn1", label: "208", colour: "Blanc", stockType: "VN" },
    trade1: { id: "trade1", label: "Golf", colour: "Gris", stockType: "VO" },
  },
};

let n = 0;
const audit = (a: Partial<FeedAudit> & Pick<FeedAudit, "action">): FeedAudit => ({
  id: `a${++n}`,
  at: `2026-03-15T10:00:${String(n % 60).padStart(2, "0")}.000Z`,
  txId: null,
  userId: "salesMgr",
  entityType: "RepairOrder",
  entityId: "ro1",
  before: null,
  after: null,
  ...a,
});
const event = (type: string, txId: string, payload: Record<string, unknown> = {}): FeedEvent => ({
  id: `e${++n}`,
  txId,
  type,
  aggregateType: "X",
  aggregateId: "x",
  payload,
});

describe("miniature scenes (D-092)", () => {
  it("makes one scene per transaction, driven by its main action, with the command's downstream effects", () => {
    const tx = "100";
    const audits = [
      audit({ action: "invoice.create", txId: tx, entityType: "Invoice", entityId: "inv1" }),
      audit({ action: "repair_order.invoice", txId: tx }),
      audit({ action: "invoice.issue", txId: tx, entityType: "Invoice", entityId: "inv1" }),
      audit({ action: "payment.record", txId: tx, entityType: "Payment", entityId: "pay1" }),
    ];
    const events = [
      event("RepairOrderInvoiced", tx),
      event("InvoiceIssued", tx, { totalInclVatCents: 12_000, kind: "INVOICE" }),
      event("JournalEntryPosted", tx),
      event("JournalEntryPosted", tx),
      event("PaymentRecorded", tx, { amountCents: 12_000, direction: "IN" }),
      event("JournalEntryPosted", "other-tx"),
    ];
    const scenes = toScenes(audits, events, refs, cast);
    expect(scenes).toHaveLength(1);
    const [s] = scenes;
    expect(s).toMatchObject({ id: tx, txId: tx, kind: "RO_INVOICED", code: "repair_order.invoice", actor: "advisor", roId: "ro1", number: "NTE-OR-2026-000001", amountCents: 12_000 });
    expect(s.effects).toMatchObject({ invoices: 1, entries: 2, cashInCents: 12_000, rosInvoiced: 1, cashOutCents: 0 });
    expect(s.vehicle?.id).toBe("car1");
    expect(s.customer).toBe("cust1");
    expect(s.link).toEqual({ resource: "workshop.repair_order", href: "/workshop/repair-orders/ro1" });
  });

  it("casts the person the record names, not the manager who ran the command", () => {
    const [clock] = toScenes(
      [audit({ action: "clocking.on", txId: "200", userId: "serviceMgr", entityId: "ro1", after: { technicianId: "tech2", at: "09:33" } })],
      [],
      refs,
      cast,
    );
    expect(clock).toMatchObject({ kind: "CLOCK_ON", slot: "TECHNICIAN", actor: "tech2", minute: 9 * 60 + 33 });

    const [signed] = toScenes(
      [
        audit({ action: "order.confirm", txId: "201", userId: "salesMgr", entityType: "SalesOrder", entityId: "order1" }),
        audit({ action: "vo.purchase", txId: "201", userId: "salesMgr", entityType: "Vehicle", entityId: "trade1" }),
      ],
      [event("SalesOrderConfirmed", "201", { totalInclVatCents: 2_500_000 })],
      refs,
      cast,
    );
    expect(signed).toMatchObject({ kind: "ORDER_SIGNED", actor: "sales2", amountCents: 2_500_000, number: "NTE-BC-2026-000001" });
    expect(signed.vehicle?.id).toBe("vn1");
    expect(signed.tradeIn?.id).toBe("trade1");
    expect(signed.effects.carsSold).toBe(1);
  });

  it("has the approver walk to the salesperson's desk", () => {
    const [approved] = toScenes(
      [audit({ action: "quote.sent", txId: "300", userId: "salesMgr", entityType: "Quote", entityId: "quote1", before: { status: "PENDING_APPROVAL" } })],
      [],
      refs,
      cast,
    );
    expect(approved).toMatchObject({ kind: "APPROVAL", detail: "approved", slot: "SALES_MANAGER", actor: "salesMgr", helper: "sales2" });

    const [asked] = toScenes(
      [audit({ action: "quote.pending_approval", txId: "301", userId: "sales2", entityType: "Quote", entityId: "quote1" })],
      [],
      refs,
      cast,
    );
    expect(asked).toMatchObject({ kind: "APPROVAL", detail: "asked", actor: "sales2", helper: "salesMgr" });
  });

  it("keeps rows without a transaction id as scenes of their own, without effects, and drops the riders", () => {
    const scenes = toScenes(
      [
        audit({ action: "repair_order.check_in", userId: "advisor" }),
        audit({ action: "payment.record", entityType: "Payment", entityId: "p" }),
        audit({ action: "invoice.issue", entityType: "Invoice", entityId: "i" }),
      ],
      [],
      refs,
      cast,
    );
    expect(scenes.map((s) => s.kind)).toEqual(["CHECK_IN"]);
    expect(scenes[0].txId).toBeNull();
    expect(Object.values(scenes[0].effects).every((v) => v === 0)).toBe(true);
  });

  it("leaves set-up rows out and keeps the order the DMS wrote", () => {
    const scenes = toScenes(
      [
        audit({ action: "user.create", at: "2026-03-15T09:00:00.000Z" }),
        audit({ action: "training_run.start", at: "2026-03-15T09:00:01.000Z" }),
        audit({ action: "repair_order.qc_pass", txId: "b", at: "2026-03-15T11:00:00.000Z" }),
        audit({ action: "repair_order.check_in", txId: "a", at: "2026-03-15T08:00:00.000Z" }),
      ],
      [],
      refs,
      cast,
    );
    expect(scenes.map((s) => s.code)).toEqual(["repair_order.check_in", "repair_order.qc_pass"]);
    expect(scenes[1].actor).toBe("serviceMgr");
  });

  it("puts the transfer target and hours clocked in the detail", () => {
    const [transfer, off] = toScenes(
      [
        audit({ action: "stock.transfer", txId: "t1", entityType: "PartTransfer", entityId: "tr", after: { to: "REN" } }),
        audit({ action: "clocking.off", txId: "t2", after: { technicianId: "tech1", centiHours: 125, at: "11:15" } }),
      ],
      [],
      refs,
      cast,
    );
    expect(transfer).toMatchObject({ kind: "TRANSFER", detail: "REN", actor: "partsMgr" });
    expect(off).toMatchObject({ kind: "CLOCK_OFF", detail: "125", actor: "tech1", minute: 675 });
  });

  it("finds a stand-in when nobody holds the job", () => {
    expect(pickFigure(cast, "PARTS_ADVISOR", null, null)).toEqual({ slot: "PARTS_MANAGER", id: "partsMgr" });
    expect(pickFigure(cast, "DEALER_PRINCIPAL", null, null)).toEqual({ slot: "ACCOUNTANT", id: "accountant" });
    expect(pickFigure(cast, "SALESPERSON", null, "sales2")).toEqual({ slot: "SALESPERSON", id: "sales2" });
    expect(pickFigure(cast, "SALESPERSON", null, "salesMgr")).toEqual({ slot: "SALESPERSON", id: "sales1" });
    expect(pickFigure([], "TECHNICIAN", null, null)).toEqual({ slot: "TECHNICIAN", id: "ghost:TECHNICIAN" });
  });

  it("picks the highest-ranked action as the main one", () => {
    const rows = [audit({ action: "payment.record" }), audit({ action: "order.invoice" }), audit({ action: "vehicle.status" })];
    expect(primaryOf(rows)?.action).toBe("order.invoice");
    expect(primaryOf([audit({ action: "user.create" })])).toBeNull();
  });

  it("knows every action the seed and the simulator write", () => {
    // From `select distinct action from audit_log` on a seeded dms_e2e.
    const seeded = `payment.record invoice.issue invoice.create vehicle.patch repair_order.add_labour repair_order.complete_job
      repair_order.add_part clocking.off clocking.on repair_order.check_in repair_order.qc_pass counter_sale.add_line
      repair_order.invoice repair_order.close vehicle.status appointment.book counter_sale.create counter_sale.invoice
      vehicle.create customer.create lead.stage repair_order.add_job lead.create quote.create quote.sent
      supplier_invoice.record purchase_order.receive purchase_order.send order.confirm vehicle.cost payment.allocate
      order.invoice vo.purchase order.deliver lettering.letter supplier_invoice.pay purchase_order.suggest
      factory_order.register factory_order.place repair_order.approve_job factory_order.ship vehicle.receive
      vehicle.reserve purchase_order.create warranty_claim.submit customer.contact.add journal_entry.post
      reservation.converted warranty_claim.accepted stock.transfer warranty_claim.paid user.create
      repair_order.decline_job quote.declined cycle_count.create repair_order.add_sublet quote.pending_approval
      cycle_count.record cycle_count.post quote.expired supplier.create supplier_invoice.approve invoice.credit
      reservation.expired period.lock warranty_claim.rejected order.cancel reservation.released supplier_invoice.reject
      clock.set accounting.install_chart role.seed web_enquiry.receive`.split(/\s+/);
    const unknown = seeded.filter((a) => isShownAction(a) && !RULES[a]);
    expect(unknown).toEqual([]);
  });
});
