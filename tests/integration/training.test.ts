import { beforeEach, describe, expect, it } from "vitest";
import { runCommand, runQuery, type Actor, type ServiceContext } from "@/lib/context";
import { ConflictError } from "@/lib/errors";
import { createVehicle, setBusinessDate } from "@/modules/core";
import { postManualEntry, recordPayment, reverseEntry } from "@/modules/accounting";
import {
  addCounterLine,
  confirmCounterSale,
  createCounterSale,
  createSuggestedOrders,
  invoiceCounterSale,
  paySupplierInvoice,
  receivePurchaseOrder,
  recordSupplierInvoice,
  sendPurchaseOrder,
  setStockLevels,
  transferStock,
} from "@/modules/parts";
import {
  acceptQuote,
  addVehicleCost,
  createLead,
  createQuote,
  decideQuoteApproval,
  deliverOrder,
  getVoFormData,
  invoiceOrder,
  orderForStock,
  purchaseVo,
  receiveVehicle,
  recordOrderPayment,
  setForSale,
  shipFactoryOrder,
  submitQuote,
} from "@/modules/sales";
import {
  addJob,
  addLabourLine,
  addPartLine,
  bookAppointment,
  checkIn,
  clockOff,
  clockOn,
  closeRepairOrder,
  completeJob,
  decideJob,
  decideWarrantyClaim,
  invoiceRepairOrder,
  qualityCheck,
  recordRoPayment,
} from "@/modules/workshop";
import {
  acknowledgeStep,
  answerQuiz,
  askColleague,
  boundBy,
  createProfile,
  findMission,
  getStepEffects,
  getTrainingHome,
  getTrainingPanel,
  MISSIONS,
  referencedBindings,
  restartMission,
  startMission,
  type StepEffects,
} from "@/modules/training";
import { db, makeActor, resetHandlers, resetWithWorkshop, sys } from "./helpers";

/** Phase 13 (D-089): missions follow what the trainee really does in the DMS. */
const D = new Date("2026-03-16"); // a Monday
let org: Awaited<ReturnType<typeof resetWithWorkshop>>;
let seller: Actor;
let manager: Actor;

const as = <T>(actor: Actor, fn: (ctx: ServiceContext) => Promise<T>) => runCommand({ actor, siteId: org.siteA.id }, fn);
const read = <T>(actor: Actor, fn: (ctx: ServiceContext) => Promise<T>) => runQuery({ actor, siteId: org.siteA.id }, fn);
const panelOf = async (actor: Actor, profileId: string) => (await read(actor, (ctx) => getTrainingPanel(ctx, profileId)))!;
const currentOf = async (actor: Actor, profileId: string) => (await panelOf(actor, profileId)).current?.key ?? null;
const accounts = (e: StepEffects | null) => (e?.entries ?? []).flatMap((x) => x.lines.map((l) => l.accountCode));

beforeEach(async () => {
  resetHandlers();
  org = await resetWithWorkshop();
  await sys((ctx) => setBusinessDate(ctx, D));
  seller = await makeActor("SALESPERSON", org.siteA.id, "seller@t.test");
  manager = await makeActor("SALES_MANAGER", org.siteA.id, "sm@t.test");
});

function profileFor(actor: Actor, roleKey: string) {
  return as(actor, (ctx) => createProfile(ctx, { name: "Léa", roleKey: roleKey as never, siteId: org.siteA.id }));
}

/** The pads' old number, replaced since January (what the parts advisor's customer reads out). */
async function supersededPads() {
  const old = await db.part.create({
    data: { partNumber: "1609438100", description: "Front brake pads (old)", family: "BRAKES", brandId: org.brand.id, supplierId: org.partsSupplier.id, discountCodeId: org.code.id, retailPriceCents: 6_200, listCostCents: 4_000 },
  });
  await db.partSupersession.create({ data: { oldPartId: old.id, newPartId: org.pads.id, effectiveOn: new Date("2026-01-01") } });
  return old;
}

async function vnInStock(vin = "VF3AAAAA0T1234567") {
  const v = await sys((ctx) =>
    createVehicle(
      ctx,
      { vin, brandId: org.brand.id, make: "Peugeot", model: "208", version: "Allure Hybrid 100", fuel: "HYBRID", co2: 102, powerHp: 100, stockType: "VN", status: "ORDERED", siteId: org.siteA.id, listPriceCents: 2_530_000, stockValueCents: 1_813_167 },
      { trusted: true },
    ),
  );
  await as(manager, (ctx) => receiveVehicle(ctx, v.id));
  return v;
}

describe("salesperson: sell a new car with a trade-in (sales2)", () => {
  it("ticks each step on the real action, lets colleagues act, and shows what the invoice posted", async () => {
    const profile = await profileFor(seller, "SALESPERSON");
    const run = await startMission(seller, profile.id, "sales2");
    const b = run.setup as Record<string, string>;
    expect(Object.keys(b).sort()).toEqual(["customer", "lead", "ownCar"]);
    expect((await db.customer.findUniqueOrThrow({ where: { id: b.customer } })).isTraining).toBe(true);
    expect((await db.lead.findUniqueOrThrow({ where: { id: b.lead } })).salespersonId).toBe(seller.userId);
    await expect(startMission(seller, profile.id, "sales2")).rejects.toThrow(ConflictError);

    expect(await panelOf(seller, profile.id)).toMatchObject({
      mission: { key: "sales2", role: "SALESPERSON" },
      roleOk: true,
      current: { key: "openLead", href: `/sales/leads/${b.lead}`, visitPath: `/sales/leads/${b.lead}` },
    });
    for (const step of ["openLead", "choose", "tradeIn"]) await as(seller, (ctx) => acknowledgeStep(ctx, profile.id, "sales2", step));
    // Action steps tick themselves: they cannot be acknowledged.
    await expect(as(seller, (ctx) => acknowledgeStep(ctx, profile.id, "sales2", "save"))).rejects.toThrow(ConflictError);
    expect(await currentOf(seller, profile.id)).toBe("save");

    const vn = await vnInStock();
    const clio = await db.vehicle.findUniqueOrThrow({ where: { id: b.ownCar } });
    const quote = await as(seller, (ctx) =>
      createQuote(ctx, {
        leadId: b.lead,
        vehicleId: vn.id,
        discountInclVatCents: 180_000, // about 7 %: the sales manager must approve
        tradeIn: { vehicleId: clio.id, vin: clio.vin, registration: clio.registration ?? undefined, make: clio.make, model: clio.model, version: clio.version, mileage: 85_400, fuel: clio.fuel, marketValueCents: 600_000, estimatedRepairCents: 40_000, offerCents: 560_000 },
      }),
    );
    expect(await currentOf(seller, profile.id)).toBe("askApproval");
    await as(seller, (ctx) => submitQuote(ctx, quote.id));

    const waiting = await panelOf(seller, profile.id);
    expect(waiting.current).toMatchObject({ key: "approved", colleague: { roleKey: "SALES_MANAGER" } });
    expect(waiting.current?.colleague?.name).toBeTruthy();
    await expect(askColleague(seller, profile.id, "sales2", "signs")).rejects.toThrow(/not the current/);
    await askColleague(seller, profile.id, "sales2", "approved");
    expect((await db.quote.findUniqueOrThrow({ where: { id: quote.id } })).status).toBe("SENT");

    expect(await currentOf(seller, profile.id)).toBe("signs");
    const order = await as(seller, (ctx) => acceptQuote(ctx, quote.id));
    expect(await currentOf(seller, profile.id)).toBe("invoice");
    await askColleague(seller, profile.id, "sales2", "invoice");
    // The trade-in settles part of the invoice, but only the customer's money ticks "payment".
    expect(await currentOf(seller, profile.id)).toBe("payment");

    const effects = await read(seller, (ctx) => getStepEffects(ctx, profile.id, "sales2", "invoice"));
    expect(effects?.activity.map((a) => a.code)).toContain("SalesOrderInvoiced");
    expect(accounts(effects).some((a) => a.startsWith("411"))).toBe(true);
    expect(accounts(effects).some((a) => a.startsWith("603"))).toBe(true);
    expect(accounts(effects).some((a) => a.startsWith("371"))).toBe(true);

    await askColleague(seller, profile.id, "sales2", "payment");
    expect(await currentOf(seller, profile.id)).toBe("handOver");
    await as(seller, (ctx) => deliverOrder(ctx, order.id, { mileage: 12 }));

    const done = await panelOf(seller, profile.id);
    expect(done.current).toBeNull();
    expect(done.finished).toBe(false);
    expect(done.quiz?.questions.map((q) => q.key)).toEqual(["approval", "overAllowance", "signature", "commission"]);
    await expect(as(seller, (ctx) => answerQuiz(ctx, profile.id, "sales2", { approval: "b" }))).rejects.toThrow(/every question/);
    const score = await as(seller, (ctx) => answerQuiz(ctx, profile.id, "sales2", { approval: "b", overAllowance: "c", signature: "a", commission: "a" }));
    expect(score).toMatchObject({ correct: 3, total: 4, perfect: false });

    const finished = await panelOf(seller, profile.id);
    expect(finished).toMatchObject({ finished: true, next: "sales1", quiz: { result: { correct: 3, total: 4, marks: { commission: false } } } });
    const home = await read(seller, (ctx) => getTrainingHome(ctx, profile.id));
    expect(home.recommended).toEqual(["intro", "salesperson"]);
    expect(home.tracks.find((t) => t.key === "salesperson")?.missions.find((m) => m.key === "sales2")).toMatchObject({ status: "done", quiz: { correct: 3, total: 4 } });
  });

  it("groups every row one command writes under one transaction id (D-090)", async () => {
    const vn = await vnInStock();
    const lead = await as(manager, (ctx) => createLead(ctx, { siteId: org.siteA.id, customerId: org.customer.id, source: "WALK_IN", interest: "VN" }));
    const quote = await as(manager, (ctx) => createQuote(ctx, { leadId: lead.id, vehicleId: vn.id }));
    await as(manager, (ctx) => submitQuote(ctx, quote.id));
    const order = await as(manager, (ctx) => acceptQuote(ctx, quote.id));
    await as(manager, (ctx) => invoiceOrder(ctx, order.id));

    const confirmed = await db.domainEvent.findFirstOrThrow({ where: { type: "SalesOrderConfirmed", aggregateId: order.id } });
    const invoiced = await db.domainEvent.findFirstOrThrow({ where: { type: "SalesOrderInvoiced", aggregateId: order.id } });
    expect(confirmed.txId).not.toBeNull();
    expect(invoiced.txId).not.toBe(confirmed.txId);
    const invoiceTx = await db.domainEvent.findMany({ where: { txId: invoiced.txId }, select: { type: true } });
    expect(invoiceTx.map((e) => e.type)).toEqual(expect.arrayContaining(["SalesOrderInvoiced", "VehicleStockMoved"]));
    expect(await db.auditLog.count({ where: { txId: invoiced.txId } })).toBeGreaterThan(0);
    expect(await db.auditLog.count({ where: { txId: invoiced.txId, action: { startsWith: "quote." } } })).toBe(0);
  });
});

describe("service advisor: from the phone call to the hand-back (service1, service2)", () => {
  it("follows booking, check-in, extra work and the hand-back; restarting starts the follow-up again", async () => {
    const advisor = org.advisor;
    const profile = await profileFor(advisor, "SERVICE_ADVISOR");
    const run = await startMission(advisor, profile.id, "service1");
    const b = run.setup as Record<string, string>;
    expect(Object.keys(b).sort()).toEqual(["car", "customer"]);
    expect((await panelOf(advisor, profile.id)).current).toMatchObject({ key: "book", href: `/workshop/planner/new?vehicle=${b.car}`, nav: "planner" });
    await expect(startMission(advisor, profile.id, "service2")).rejects.toThrow(/previous mission/);

    const appt = await as(advisor, (ctx) =>
      bookAppointment(ctx, { siteId: org.siteA.id, customerId: b.customer, vehicleId: b.car, technicianId: org.technician.userId, date: "2026-03-16", startMinute: "09:00", plannedCentiHours: "2", concern: "60,000 km service, brakes squeak" }),
    );
    expect((await panelOf(advisor, profile.id)).current).toMatchObject({ key: "checkIn", href: `/workshop/repair-orders/new?appointment=${appt.id}` });
    const ro = await as(advisor, (ctx) => checkIn(ctx, { siteId: org.siteA.id, appointmentId: appt.id, customerId: b.customer, vehicleId: b.car, mileageIn: 58_200, fuelLevelPct: 50, signedBy: "Sophie Garnier" }));
    const service = await db.roJob.findFirstOrThrow({ where: { roId: ro.id }, orderBy: { lineNo: "asc" } });
    expect(await currentOf(advisor, profile.id)).toBe("labour");
    await as(advisor, (ctx) => addLabourLine(ctx, ro.id, service.id, { operationCode: "OIL-SVC" }));
    expect(await currentOf(advisor, profile.id)).toBe("parts");
    await as(advisor, (ctx) => addPartLine(ctx, ro.id, service.id, { partNumber: "1109AY", qty: 1 }));
    expect(await currentOf(advisor, profile.id)).toBe("extraJob");

    const brakes = await as(advisor, (ctx) => addJob(ctx, ro.id, { description: "Front brake pads", isAdditional: true }));
    await as(advisor, (ctx) => addLabourLine(ctx, ro.id, brakes.id, { operationCode: "BRK-PADS-F" }));
    expect(await currentOf(advisor, profile.id)).toBe("approval");
    await as(advisor, (ctx) => decideJob(ctx, ro.id, brakes.id, { approve: true }));
    expect((await panelOf(advisor, profile.id)).current).toMatchObject({ key: "work", colleague: { roleKey: "TECHNICIAN" } });
    await askColleague(advisor, profile.id, "service1", "work");
    expect(await db.clocking.count({ where: { job: { roId: ro.id } } })).toBe(2);
    expect(await currentOf(advisor, profile.id)).toBe("qc");
    await as(advisor, (ctx) => qualityCheck(ctx, ro.id, { pass: true }));
    expect(await currentOf(advisor, profile.id)).toBeNull();
    expect((await panelOf(advisor, profile.id)).next).toBeNull(); // the quiz is not answered yet

    // service2 continues on the same repair order.
    const run2 = await startMission(advisor, profile.id, "service2");
    expect(run2.setup).toMatchObject({ ro: ro.id, car: b.car, customer: b.customer, appointment: appt.id });
    expect((await panelOf(advisor, profile.id)).current).toMatchObject({ key: "invoice", href: `/workshop/repair-orders/${ro.id}` });
    await as(advisor, (ctx) => invoiceRepairOrder(ctx, ro.id));
    const effects = await read(advisor, (ctx) => getStepEffects(ctx, profile.id, "service2", "invoice"));
    expect(accounts(effects)).toEqual(expect.arrayContaining(["706100", "707300"]));
    expect(effects?.partMoves).toEqual([]); // the parts left stock when they were added
    expect(await currentOf(advisor, profile.id)).toBe("payment");
    await as(advisor, (ctx) => recordRoPayment(ctx, ro.id, { method: "CARD" }));
    await as(advisor, (ctx) => closeRepairOrder(ctx, ro.id));
    expect((await panelOf(advisor, profile.id)).current).toMatchObject({ key: "history", visitPath: `/vehicles/${b.car}` });
    await as(advisor, (ctx) => acknowledgeStep(ctx, profile.id, "service2", "history"));
    expect(await currentOf(advisor, profile.id)).toBeNull();

    // Restarting service1 gives fresh records and drops the mission that continued from it.
    const again = await restartMission(advisor, profile.id, "service1");
    expect((again.setup as Record<string, string>).car).not.toBe(b.car);
    expect(await db.trainingRun.findMany({ where: { profileId: profile.id }, select: { missionId: true } })).toEqual([{ missionId: "service1" }]);
    expect(await currentOf(advisor, profile.id)).toBe("book");
  });
});

describe("mission setups", () => {
  it("give every step the records it refers to, at the trainee's site", async () => {
    // What the intro and the used-car sale start from: a delivered sale and a used car for sale.
    const vn = await vnInStock();
    const lead = await as(manager, (ctx) => createLead(ctx, { siteId: org.siteA.id, customerId: org.customer.id, source: "WALK_IN", interest: "VN" }));
    const quote = await as(manager, (ctx) => createQuote(ctx, { leadId: lead.id, vehicleId: vn.id }));
    await as(manager, (ctx) => submitQuote(ctx, quote.id));
    const order = await as(manager, (ctx) => acceptQuote(ctx, quote.id));
    const invoiced = await as(manager, (ctx) => invoiceOrder(ctx, order.id));
    const invoice = await db.invoice.findUniqueOrThrow({ where: { id: invoiced.invoiceId! } });
    await as(manager, (ctx) => recordOrderPayment(ctx, order.id, { amountCents: invoice.totalInclVatCents - invoice.paidCents, method: "TRANSFER" }));
    await as(manager, (ctx) => deliverOrder(ctx, order.id, { mileage: 10 }));
    await sys((ctx) =>
      createVehicle(
        ctx,
        { vin: "VF3CCCCC0K7777777", registration: "CC-777-CC", brandId: org.brand.id, make: "Peugeot", model: "2008", version: "Allure", mileage: 52_000, fuel: "PETROL", stockType: "VO", status: "FOR_SALE", siteId: org.siteA.id, listPriceCents: 1_490_000, stockValueCents: 1_150_000 },
        { trusted: true },
      ),
    );

    // What the managers' discount quotes start from: a new car still in stock.
    const vnForQuotes = await vnInStock("VF3BBBBB0T2222222");

    // What the parts and accounting missions start from: a replaced part number, a parts manager.
    await supersededPads();
    const partsManager = await makeActor("PARTS_MANAGER", org.siteA.id, "pm@t.test");

    const profile = await profileFor(seller, "SALESPERSON");
    const setups: Record<string, Record<string, string>> = {};
    for (const m of MISSIONS.filter((m) => m.setup)) {
      const run = await startMission(seller, profile.id, m.key);
      setups[m.key] = run.setup as Record<string, string>;
      expect(await db.trainingRun.count({ where: { profileId: profile.id, missionId: m.key, siteId: org.siteA.id } })).toBe(1);
    }
    for (const m of MISSIONS.filter((m) => m.setup || m.inheritsFrom)) {
      const parent = m.inheritsFrom ? findMission(m.inheritsFrom)! : null;
      const known = new Set([...Object.keys(setups[m.key] ?? {}), ...(parent ? [...Object.keys(setups[parent.key]), ...parent.steps.flatMap(boundBy)] : [])]);
      for (const s of m.steps) {
        for (const ref of referencedBindings(s)) expect(known.has(ref), `${m.key}.${s.key}: $${ref}`).toBe(true);
        boundBy(s).forEach((x) => known.add(x));
      }
    }
    expect(setups.intro3).toMatchObject({ order: order.id, invoice: invoice.id, customer: org.customer.id });
    // Training customers are never the delivered sale the intro shows.
    expect((await db.customer.findMany({ where: { isTraining: true } })).length).toBe(13);
    // Every value a mission's texts show comes from its setup.
    for (const m of MISSIONS.filter((m) => m.show)) for (const k of m.show!) expect(setups[m.key]?.[k], `${m.key}: {${k}}`).toBeTruthy();

    // The intro shows what that invoice posted, whatever the trainee's job.
    const intro = await read(seller, (ctx) => getStepEffects(ctx, profile.id, "intro3", "behind"));
    expect(accounts(intro).some((a) => a.startsWith("603"))).toBe(true);

    // The warranty car is checked in by the service advisor, its service labour already on.
    const ro = await db.repairOrder.findUniqueOrThrow({ where: { id: setups.service3.ro }, include: { jobs: { include: { labourLines: { include: { operation: true } } } } } });
    expect(ro).toMatchObject({ advisorId: org.advisor.userId, customerId: setups.service3.customer, vehicleId: setups.service3.car });
    expect(ro.jobs[0].labourLines).toHaveLength(1);

    // The technician's job: checked in by the advisor with its brake labour, not yet clocked.
    const job = await db.repairOrder.findUniqueOrThrow({ where: { id: setups.tech1.ro }, include: { jobs: { include: { labourLines: { include: { operation: true } } } } } });
    expect(job).toMatchObject({ number: setups.tech1.roNumber, advisorId: org.advisor.userId, status: "CHECKED_IN" });
    expect(job.jobs[0].labourLines[0].operation?.code).toBe("BRK-PADS-F");
    // The garage asks for the old number, which the site sells as the new one.
    expect(setups.counter1).toMatchObject({ oldNumber: "1609438100", newNumber: org.pads.partNumber });
    expect((await db.customer.findUniqueOrThrow({ where: { id: setups.counter1.customer } })).priceClass).toBe("TRADE");
    // The company invoice was issued three weeks ago, on 30 days, and posted its entry.
    const companyInvoice = await db.invoice.findUniqueOrThrow({ where: { id: setups.acc1.invoice } });
    expect(companyInvoice).toMatchObject({ status: "ISSUED", journalEntryId: setups.acc1.entry, issueDate: new Date("2026-02-23") });
    expect(companyInvoice.dueDate).toEqual(new Date("2026-03-25"));
    // The supplier invoice was ordered, received and matched by the parts manager.
    expect(await db.supplierInvoice.findUniqueOrThrow({ where: { id: setups.acc2.supplierInvoice } })).toMatchObject({ status: "MATCHED", supplierId: setups.acc2.supplier });
    expect((await db.auditLog.findFirstOrThrow({ where: { action: "supplier_invoice.record", entityId: setups.acc2.supplierInvoice } })).userId).toBe(partsManager.userId);

    // A colleague's quotes wait for a manager: 8 % for the sales manager, 12 % for the dealer principal.
    for (const [key, role] of [["manager1", "SALES_MANAGER"], ["group1", "DEALER_PRINCIPAL"]] as const) {
      const q = await db.quote.findUniqueOrThrow({ where: { id: setups[key].quote } });
      expect(q, key).toMatchObject({ status: "PENDING_APPROVAL", number: setups[key].quoteNumber, vehicleId: vnForQuotes.id });
      const request = await db.approvalRequest.findFirstOrThrow({ where: { entityType: "Quote", entityId: q.id, status: "PENDING" }, include: { rule: { include: { approverRole: true } } } });
      expect(request.rule.approverRole.key, key).toBe(role);
    }
    // The private seller's car is still his; the built factory order was placed weeks ago, for stock.
    expect(await db.vehicle.findUniqueOrThrow({ where: { id: setups.manager2.car } })).toMatchObject({ status: "CUSTOMER", ownerCustomerId: setups.manager2.seller });
    expect(await db.factoryOrder.findFirstOrThrow({ where: { vehicleId: setups.manager3.car } })).toMatchObject({ number: setups.manager3.foNumber, status: "ORDERED", salesOrderId: null, orderedOn: new Date("2026-02-01") });
    // The serviced Clio waits for its quality check; the Captur bought by the sales manager waits at intake.
    expect(await db.repairOrder.findUniqueOrThrow({ where: { id: setups.workshop1.ro } })).toMatchObject({ number: setups.workshop1.roNumber, status: "QUALITY_CHECK" });
    expect(await db.vehicle.findUniqueOrThrow({ where: { id: setups.workshop2.car } })).toMatchObject({ stockType: "VO", status: "INTAKE", registration: setups.workshop2.plate });
    expect((await db.domainEvent.findFirstOrThrow({ where: { type: "VoPurchased", aggregateId: setups.workshop2.car } })).userId).toBe(manager.userId);
    // The warranty repair was invoiced: its claim is with the manufacturer.
    expect(await db.warrantyClaim.findUniqueOrThrow({ where: { id: setups.workshop3.claim } })).toMatchObject({ number: setups.workshop3.claimNumber, status: "SUBMITTED", roId: setups.workshop3.ro });

    // The last mission started is the one the panel shows; a salesperson is not a dealer principal.
    expect(await panelOf(seller, profile.id)).toMatchObject({ mission: { key: "group1" }, roleOk: false });
  });
});

describe("technician: your job card (tech1)", () => {
  it("ticks on the technician's own clocking and job done, and names the repair order", async () => {
    const tech = org.technician;
    const profile = await profileFor(tech, "TECHNICIAN");
    const b = (await startMission(tech, profile.id, "tech1")).setup as Record<string, string>;
    expect(await panelOf(tech, profile.id)).toMatchObject({ roleOk: true, values: { roNumber: b.roNumber }, current: { key: "jobCard", targets: ["job-1-lines"] } });
    await as(tech, (ctx) => acknowledgeStep(ctx, profile.id, "tech1", "jobCard"));
    const job = await db.roJob.findFirstOrThrow({ where: { roId: b.ro } });

    // Another technician clocking that job does not tick the trainee's step.
    const colleague = await makeActor("TECHNICIAN", org.siteA.id, "tech2@t.test");
    await db.technician.create({ data: { userId: colleague.userId!, siteId: org.siteA.id, dailyCapacityCentiHours: 780 } });
    await as(colleague, (ctx) => clockOn(ctx, { jobId: job.id, time: 480 }));
    await as(colleague, (ctx) => clockOff(ctx, { time: 500 }));
    expect(await currentOf(tech, profile.id)).toBe("clockOn");
    await as(tech, (ctx) => clockOn(ctx, { jobId: job.id, time: 540 }));
    expect(await currentOf(tech, profile.id)).toBe("clockOff");
    await as(tech, (ctx) => clockOff(ctx, { time: 615 }));
    expect(await currentOf(tech, profile.id)).toBe("jobDone");
    await as(tech, (ctx) => completeJob(ctx, b.ro, job.id));
    expect(await currentOf(tech, profile.id)).toBe("productivity");
    await as(tech, (ctx) => acknowledgeStep(ctx, profile.id, "tech1", "productivity"));
    expect((await panelOf(tech, profile.id)).quiz).not.toBeNull();
    expect(await db.clocking.findFirstOrThrow({ where: { jobId: job.id, technicianId: tech.userId! } })).toMatchObject({ centiHours: 125 });
  });
});

describe("parts advisor: a garage at the counter (counter1)", () => {
  it("ticks on the old number, the reservation and the invoice on account, which takes the parts out at PMP", async () => {
    await supersededPads();
    const advisor = await makeActor("PARTS_ADVISOR", org.siteA.id, "pa@t.test");
    const profile = await profileFor(advisor, "PARTS_ADVISOR");
    const b = (await startMission(advisor, profile.id, "counter1")).setup as Record<string, string>;
    expect((await panelOf(advisor, profile.id)).current).toMatchObject({ key: "create", href: `/parts/counter/new?customer=${b.customer}` });

    const sale = await as(advisor, (ctx) => createCounterSale(ctx, { siteId: org.siteA.id, customerId: b.customer }));
    expect(sale.priceClass).toBe("TRADE");
    // The new number does not tick the step: it is about the old one.
    await as(advisor, (ctx) => addCounterLine(ctx, sale.id, { partNumber: org.filter.partNumber, qty: 1 }));
    expect(await currentOf(advisor, profile.id)).toBe("addLine");
    await as(advisor, (ctx) => addCounterLine(ctx, sale.id, { partNumber: b.oldNumber, qty: 2 }));
    expect(await currentOf(advisor, profile.id)).toBe("confirm");
    await as(advisor, (ctx) => confirmCounterSale(ctx, sale.id));
    expect(await currentOf(advisor, profile.id)).toBe("invoice");
    await as(advisor, (ctx) => invoiceCounterSale(ctx, sale.id, { paymentMethod: "ACCOUNT" }));
    expect((await panelOf(advisor, profile.id)).current).toMatchObject({ key: "stock", visitPath: `/parts/stock/${b.stockItem}` });

    const effects = await read(advisor, (ctx) => getStepEffects(ctx, profile.id, "counter1", "invoice"));
    expect(accounts(effects)).toEqual(expect.arrayContaining(["411000", "373000"]));
    expect(effects!.partMoves.find((m) => m.partNumber === org.pads.partNumber)?.qty).toBe("-2");
  });
});

describe("parts manager: reorder, and move dead stock (stock1, stock2)", () => {
  it("follows the levels, the suggested order, the receipt and the supplier invoice; a transfer posts through the liaison account", async () => {
    const pm = await makeActor("PARTS_MANAGER", org.siteA.id, "pm@t.test");
    const profile = await profileFor(pm, "PARTS_MANAGER");
    const b = (await startMission(pm, profile.id, "stock1")).setup as Record<string, string>;
    expect((await panelOf(pm, profile.id)).current?.targets).toEqual(["levels-min", "levels-max"]);

    await as(pm, (ctx) => setStockLevels(ctx, { siteId: org.siteA.id, partId: b.part, minQty: 40, maxQty: 60 }));
    expect((await panelOf(pm, profile.id)).current).toMatchObject({ key: "suggest", targets: [`suggest-order-${b.partNumber}`] });
    const [po] = await as(pm, (ctx) => createSuggestedOrders(ctx, { siteId: org.siteA.id, stockItemIds: [b.item] }));
    expect((await panelOf(pm, profile.id)).current).toMatchObject({ key: "send", href: `/parts/purchasing/${po.id}` });
    await as(pm, (ctx) => sendPurchaseOrder(ctx, po.id));
    const line = await db.purchaseOrderLine.findFirstOrThrow({ where: { purchaseOrderId: po.id } });
    await as(pm, (ctx) => receivePurchaseOrder(ctx, po.id, { lines: [{ poLineId: line.id, qty: String(line.qtyOrdered) }] }));
    expect(await currentOf(pm, profile.id)).toBe("invoice");
    expect(accounts(await read(pm, (ctx) => getStepEffects(ctx, profile.id, "stock1", "receive")))).toEqual(expect.arrayContaining(["373000", "408100"]));
    const received = await db.goodsReceiptLine.findFirstOrThrow({ where: { receipt: { purchaseOrderId: po.id } } });
    await as(pm, (ctx) => recordSupplierInvoice(ctx, { siteId: org.siteA.id, supplierId: b.supplier, supplierReference: "FAC-1", invoiceDate: "2026-03-16", lines: [{ receiptLineId: received.id, qty: String(line.qtyOrdered) }] }));
    expect((await panelOf(pm, profile.id)).quiz).not.toBeNull();

    await startMission(pm, profile.id, "stock2");
    await as(pm, (ctx) => acknowledgeStep(ctx, profile.id, "stock2", "obsolete"));
    const transfer = await as(pm, (ctx) => transferStock(ctx, { fromSiteId: org.siteA.id, toSiteId: org.siteB.id, lines: [{ partNumber: org.filter.partNumber, qty: 1 }] }));
    expect((await panelOf(pm, profile.id)).current).toMatchObject({ key: "sent", visitPath: `/parts/stock/transfers/${transfer.id}` });
    expect(accounts(await read(pm, (ctx) => getStepEffects(ctx, profile.id, "stock2", "transfer")))).toContain("181000");
  });
});

describe("accountant: get paid, pay a supplier, correct, close (acc1–acc4)", () => {
  it("ticks on the payment, the supplier payment and the reversal of the trainee's own entry", async () => {
    await makeActor("PARTS_MANAGER", org.siteA.id, "pm@t.test");
    const acct = await makeActor("ACCOUNTANT", org.siteA.id, "acct@t.test");
    const profile = await profileFor(acct, "ACCOUNTANT");

    const b1 = (await startMission(acct, profile.id, "acc1")).setup as Record<string, string>;
    for (const step of ["invoice", "entry"]) await as(acct, (ctx) => acknowledgeStep(ctx, profile.id, "acc1", step));
    const invoice = await db.invoice.findUniqueOrThrow({ where: { id: b1.invoice } });
    await as(acct, (ctx) =>
      recordPayment(ctx, { siteId: org.siteA.id, direction: "IN", method: "TRANSFER", customerId: b1.customer, amountCents: invoice.totalInclVatCents, allocations: [{ invoiceId: invoice.id, amountCents: invoice.totalInclVatCents }] }),
    );
    expect((await panelOf(acct, profile.id)).current).toMatchObject({ key: "ledger", visitPath: `/accounting/ledgers/customer/${b1.customer}` });
    expect(accounts(await read(acct, (ctx) => getStepEffects(ctx, profile.id, "acc1", "payment")))).toEqual(expect.arrayContaining(["512100", "411000"]));

    const b2 = (await startMission(acct, profile.id, "acc2")).setup as Record<string, string>;
    await as(acct, (ctx) => acknowledgeStep(ctx, profile.id, "acc2", "match"));
    await as(acct, (ctx) => paySupplierInvoice(ctx, b2.supplierInvoice, { method: "TRANSFER" }));
    expect((await panelOf(acct, profile.id)).current).toMatchObject({ key: "ledger", visitPath: `/accounting/ledgers/supplier/${b2.supplier}` });

    await startMission(acct, profile.id, "acc3");
    const entry = await as(acct, (ctx) =>
      postManualEntry(ctx, {
        siteId: org.siteA.id,
        journalCode: "OD",
        entryDate: "2026-03-16",
        label: "Phone bill",
        lines: [
          { accountCode: "626000", debitCents: 8_000, departmentCode: "OVERHEAD" },
          { accountCode: "445660", debitCents: 1_600 },
          { accountCode: "512100", creditCents: 9_600 },
        ],
      }),
    );
    expect(await currentOf(acct, profile.id)).toBe("reverse");
    await as(acct, (ctx) => reverseEntry(ctx, entry.id, "Posted twice"));
    expect((await panelOf(acct, profile.id)).quiz).not.toBeNull();

    await startMission(acct, profile.id, "acc4");
    for (const step of ["trialBalance", "pnl", "vat", "periods", "lock"]) await as(acct, (ctx) => acknowledgeStep(ctx, profile.id, "acc4", step));
    expect((await panelOf(acct, profile.id)).quiz).not.toBeNull();
  });
});

describe("sales manager: approve, buy a used car, order from the factory (manager1–manager3)", () => {
  it("ticks on the manager's decision, the purchase with its cost and price, and the factory order's arrival", async () => {
    await vnInStock();
    const profile = await profileFor(manager, "SALES_MANAGER");

    // manager1: the salesperson's 8 % discount waits for the manager.
    const m1 = (await startMission(manager, profile.id, "manager1")).setup as Record<string, string>;
    expect(await db.quote.findUniqueOrThrow({ where: { id: m1.quote } })).toMatchObject({ salespersonId: seller.userId, discountBp: 800 });
    expect(await panelOf(manager, profile.id)).toMatchObject({ roleOk: true, values: { quoteNumber: m1.quoteNumber }, current: { key: "pipeline" } });
    await as(manager, (ctx) => acknowledgeStep(ctx, profile.id, "manager1", "pipeline"));
    await as(manager, (ctx) => acknowledgeStep(ctx, profile.id, "manager1", "margin"));
    expect(await currentOf(manager, profile.id)).toBe("decide");
    await as(manager, (ctx) => decideQuoteApproval(ctx, m1.quote, "APPROVE", "The margin holds"));
    expect((await panelOf(manager, profile.id)).quiz).not.toBeNull();
    expect((await db.quote.findUniqueOrThrow({ where: { id: m1.quote } })).status).toBe("SENT");

    // manager2: the purchase form starts from the seller's own car.
    const m2 = (await startMission(manager, profile.id, "manager2")).setup as Record<string, string>;
    const form = await read(manager, (ctx) => getVoFormData(ctx, { sellerId: m2.seller, vehicleId: m2.car }));
    expect(form.prefill).toMatchObject({ customerId: m2.seller, vehicle: { make: "Peugeot", model: "3008", fuel: "DIESEL", mileage: "78000" } });
    await as(manager, (ctx) => purchaseVo(ctx, { siteId: org.siteA.id, source: "PRIVATE", customerId: m2.seller, priceCents: 1_650_000, vehicle: form.prefill!.vehicle as never }));
    expect(await currentOf(manager, profile.id)).toBe("cost");
    await as(manager, (ctx) => addVehicleCost(ctx, m2.car, { kind: "RECONDITIONING", label: "Tyres and valet", amountCents: 45_000, supplierId: org.bodyshop.id }));
    expect(await currentOf(manager, profile.id)).toBe("onSale");
    await as(manager, (ctx) => setForSale(ctx, m2.car, { listPriceCents: 1_990_000 }));
    expect(await currentOf(manager, profile.id)).toBe("register");
    await as(manager, (ctx) => acknowledgeStep(ctx, profile.id, "manager2", "register"));
    expect((await panelOf(manager, profile.id)).quiz).not.toBeNull();
    // The seller's car itself became stock, at its price plus the reconditioning.
    expect(await db.vehicle.findUniqueOrThrow({ where: { id: m2.car } })).toMatchObject({ stockType: "VO", status: "FOR_SALE", vatRegime: "MARGIN", stockValueCents: 1_695_000, ownerCustomerId: null });

    // manager3: the trainee's own stock order, then the order the plant has built.
    const m3 = (await startMission(manager, profile.id, "manager3")).setup as Record<string, string>;
    const built = await db.factoryOrder.findFirstOrThrow({ where: { vehicleId: m3.car } });
    expect(await currentOf(manager, profile.id)).toBe("order");
    await as(manager, (ctx) => orderForStock(ctx, { siteId: org.siteA.id, catalogueVersionId: org.version.id, colour: "Grey" }));
    expect(await currentOf(manager, profile.id)).toBe("portal");
    await as(manager, (ctx) => acknowledgeStep(ctx, profile.id, "manager3", "portal"));
    await as(manager, (ctx) => shipFactoryOrder(ctx, built.id));
    expect(await currentOf(manager, profile.id)).toBe("receive");
    await as(manager, (ctx) => receiveVehicle(ctx, m3.car));
    expect((await panelOf(manager, profile.id)).quiz).not.toBeNull();
    // Its arrival booked the manufacturer's invoice and the car into stock at cost.
    expect(accounts(await read(manager, (ctx) => getStepEffects(ctx, profile.id, "manager3", "receive")))).toEqual(expect.arrayContaining(["371000", "401100"]));
  });
});

describe("service manager: quality, a used car's preparation, warranty (workshop1–workshop3)", () => {
  it("ticks on the quality check, the internal repair order added to the car's cost, and the manufacturer's decision", async () => {
    const sm = org.workshopManager;
    const profile = await profileFor(sm, "SERVICE_MANAGER");

    // workshop1: the technician has finished; the car waits for the manager's check.
    const w1 = (await startMission(sm, profile.id, "workshop1")).setup as Record<string, string>;
    expect(await panelOf(sm, profile.id)).toMatchObject({ roleOk: true, values: { roNumber: w1.roNumber }, current: { key: "qc" } });
    await as(sm, (ctx) => qualityCheck(ctx, w1.ro, { pass: true }));
    expect(await currentOf(sm, profile.id)).toBe("productivity");
    await as(sm, (ctx) => acknowledgeStep(ctx, profile.id, "workshop1", "productivity"));
    await as(sm, (ctx) => acknowledgeStep(ctx, profile.id, "workshop1", "rates"));
    expect((await panelOf(sm, profile.id)).quiz).not.toBeNull();

    // workshop2: the sales manager's purchase is prepared on an internal repair order.
    const w2 = (await startMission(sm, profile.id, "workshop2")).setup as Record<string, string>;
    const before = await db.vehicle.findUniqueOrThrow({ where: { id: w2.car } });
    const ro = await as(sm, (ctx) => checkIn(ctx, { siteId: org.siteA.id, kind: "INTERNAL", vehicleId: w2.car, mileageIn: before.mileage + 3, fuelLevelPct: 25, concern: "Pre-sale inspection and service" }));
    expect(await currentOf(sm, profile.id)).toBe("labour");
    const job = await db.roJob.findFirstOrThrow({ where: { roId: ro.id } });
    await as(sm, (ctx) => addLabourLine(ctx, ro.id, job.id, { operationCode: "OIL-SVC" }));
    expect(await currentOf(sm, profile.id)).toBe("work");
    await askColleague(sm, profile.id, "workshop2", "work");
    expect(await currentOf(sm, profile.id)).toBe("qc");
    await as(sm, (ctx) => qualityCheck(ctx, ro.id, { pass: true }));
    expect(await currentOf(sm, profile.id)).toBe("invoice");
    await as(sm, (ctx) => invoiceRepairOrder(ctx, ro.id));
    expect((await panelOf(sm, profile.id)).quiz).not.toBeNull();
    // The work now sits in the used car's value, through the internal entry.
    expect((await db.vehicle.findUniqueOrThrow({ where: { id: w2.car } })).stockValueCents).toBeGreaterThan(before.stockValueCents);
    expect(accounts(await read(sm, (ctx) => getStepEffects(ctx, profile.id, "workshop2", "invoice")))).toEqual(expect.arrayContaining(["372000"]));

    // workshop3: the claim waits for the manufacturer's answer.
    const w3 = (await startMission(sm, profile.id, "workshop3")).setup as Record<string, string>;
    expect(await panelOf(sm, profile.id)).toMatchObject({ values: { claimNumber: w3.claimNumber }, current: { key: "claims" } });
    await as(sm, (ctx) => acknowledgeStep(ctx, profile.id, "workshop3", "claims"));
    await as(sm, (ctx) => decideWarrantyClaim(ctx, w3.claim, { decision: "ACCEPTED" }));
    expect(await currentOf(sm, profile.id)).toBe("paid");
    await as(sm, (ctx) => acknowledgeStep(ctx, profile.id, "workshop3", "paid"));
    expect((await panelOf(sm, profile.id)).quiz).not.toBeNull();
  });
});

describe("dealer principal: run the group (group1)", () => {
  it("leaves the 12 % discount to the dealer principal, whose decision ticks the step", async () => {
    await vnInStock();
    const dp = await makeActor("DEALER_PRINCIPAL", org.siteA.id, "dp@t.test");
    const profile = await profileFor(dp, "DEALER_PRINCIPAL");
    const g = (await startMission(dp, profile.id, "group1")).setup as Record<string, string>;
    await as(dp, (ctx) => acknowledgeStep(ctx, profile.id, "group1", "dashboard"));
    expect(await currentOf(dp, profile.id)).toBe("approve");
    // Beyond 10 %, the sales manager cannot decide.
    await expect(as(manager, (ctx) => decideQuoteApproval(ctx, g.quote, "APPROVE"))).rejects.toThrow(/Dealer principal/i);
    expect(await currentOf(dp, profile.id)).toBe("approve");
    await as(dp, (ctx) => decideQuoteApproval(ctx, g.quote, "APPROVE", "Worth it against the competitor"));
    expect(await currentOf(dp, profile.id)).toBe("stock");
    await as(dp, (ctx) => acknowledgeStep(ctx, profile.id, "group1", "stock"));
    await as(dp, (ctx) => acknowledgeStep(ctx, profile.id, "group1", "pnl"));
    expect((await panelOf(dp, profile.id)).quiz).not.toBeNull();
  });
});
