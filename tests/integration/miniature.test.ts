import { beforeEach, describe, expect, it } from "vitest";
import { runCommand, SYSTEM_ACTOR, type Actor, type ServiceContext } from "@/lib/context";
import { NotFoundError } from "@/lib/errors";
import { createCustomer } from "@/modules/core";
import { addLabourLine, checkIn, clockOff, clockOn, invoiceRepairOrder, qualityCheck } from "@/modules/workshop";
import { getMiniatureDay, getMiniatureEffects, getMiniatureHome, getMiniatureSince } from "@/modules/miniature";
import { db, makeActor, resetHandlers, resetWithWorkshop } from "./helpers";

const D = new Date("2026-03-16"); // a Monday
let org: Awaited<ReturnType<typeof resetWithWorkshop>>;

const at = <T>(actor: Actor, siteId: string, fn: (ctx: ServiceContext) => Promise<T>, businessDate = D) => runCommand({ actor, siteId, businessDate }, fn);
const asA = <T>(actor: Actor, fn: (ctx: ServiceContext) => Promise<T>) => at(actor, org.siteA.id, fn);

beforeEach(async () => {
  resetHandlers();
  org = await resetWithWorkshop();
});

/** A repair order through the workshop at site A; the workshop manager clocks for the technician, as the simulator does. */
async function workshopDay() {
  const ro = await asA(org.advisor, (ctx) =>
    checkIn(ctx, { siteId: org.siteA.id, customerId: org.customer.id, vehicleId: org.car.id, mileageIn: 45_000, fuelLevelPct: 50, damages: "", signedBy: "Jeanne Martin", concern: "Service" }),
  );
  const job = await db.roJob.findFirstOrThrow({ where: { roId: ro.id } });
  await asA(org.advisor, (ctx) => addLabourLine(ctx, ro.id, job.id, { operationCode: "OIL-SVC" }));
  await asA(org.workshopManager, (ctx) => clockOn(ctx, { jobId: job.id, technicianId: org.technician.userId!, time: "08:10" }));
  await asA(org.workshopManager, (ctx) => clockOff(ctx, { technicianId: org.technician.userId!, time: "09:05", jobDone: true }));
  await asA(org.workshopManager, (ctx) => qualityCheck(ctx, ro.id, { pass: true }));
  await asA(org.advisor, (ctx) => invoiceRepairOrder(ctx, ro.id, { paymentMethod: "CARD" }));
  return ro;
}

describe("miniature dealership (D-092)", () => {
  it("acts a site's day from the log: one scene per command, played by the person the record names", async () => {
    const ro = await workshopDay();
    // Activity at the other site stays there.
    await at(SYSTEM_ACTOR, org.siteB.id, (ctx) => createCustomer(ctx, { kind: "INDIVIDUAL", firstName: "Léa", lastName: "Durand" }));

    const day = await asA(org.workshopManager, (ctx) => getMiniatureDay(ctx, "2026-03-16"));
    expect(day).not.toBeNull();
    const kinds = day!.scenes.map((s) => s.kind);
    expect(kinds).toEqual(["CHECK_IN", "GENERIC", "CLOCK_ON", "CLOCK_OFF", "QC_READY", "RO_INVOICED"]);
    expect(kinds).not.toContain("WALK_IN");

    const byKind = Object.fromEntries(day!.scenes.map((s) => [s.kind, s]));
    expect(byKind.CHECK_IN).toMatchObject({ actor: org.advisor.userId, roId: ro.id, number: ro.number, customer: org.customer.id });
    expect(byKind.CHECK_IN.vehicle?.id).toBe(org.car.id);
    // The manager clicked, the technician is the one who walks to the bay, at the real minute.
    expect(byKind.CLOCK_ON).toMatchObject({ actor: org.technician.userId, slot: "TECHNICIAN", minute: 8 * 60 + 10 });
    expect(byKind.CLOCK_OFF).toMatchObject({ actor: org.technician.userId, minute: 9 * 60 + 5 });
    expect(byKind.QC_READY.actor).toBe(org.workshopManager.userId);

    const invoice = await db.invoice.findFirstOrThrow({ where: { sourceType: "REPAIR_ORDER", sourceId: ro.id } });
    const inv = byKind.RO_INVOICED;
    expect(inv.txId).not.toBeNull();
    expect(inv.amountCents).toBe(invoice.totalInclVatCents);
    expect(inv.effects).toMatchObject({ rosInvoiced: 1, invoices: 1, cashInCents: invoice.totalInclVatCents });
    expect(inv.effects.entries).toBeGreaterThanOrEqual(2); // the invoice and the payment
    expect(inv.link?.href).toBe(`/workshop/repair-orders/${ro.id}`);

    // Minutes run in order, within opening hours.
    const minutes = day!.scenes.map((s) => s.minute!);
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    expect(Math.min(...minutes)).toBeGreaterThanOrEqual(480);
    expect(day!.snapshot.bays).toBeGreaterThanOrEqual(0);

    // Behind the scenes: what the invoicing command wrote, but only for this site's transactions.
    const effects = await asA(org.workshopManager, (ctx) => getMiniatureEffects(ctx, inv.txId!));
    expect(effects.entries.length).toBe(inv.effects.entries);
    const other = await db.auditLog.findFirstOrThrow({ where: { siteId: org.siteB.id, action: "customer.create" } });
    await expect(asA(org.workshopManager, (ctx) => getMiniatureEffects(ctx, other.txId!.toString()))).rejects.toThrow(NotFoundError);
    await expect(asA(org.workshopManager, (ctx) => getMiniatureEffects(ctx, "not-a-tx"))).rejects.toThrow(NotFoundError);
  });

  it("drops links the viewer cannot open", async () => {
    await workshopDay();
    const salesperson = await makeActor("SALESPERSON", org.siteA.id, "sales@t.test");
    const day = await asA(salesperson, (ctx) => getMiniatureDay(ctx, "2026-03-16"));
    expect(day!.scenes.length).toBeGreaterThan(0);
    expect(day!.scenes.every((s) => s.link === null)).toBe(true);
  });

  it("lists the site's staff and its days, and opens on the last day before today", async () => {
    await workshopDay();
    const home = await at(org.workshopManager, org.siteA.id, (ctx) => getMiniatureHome(ctx), new Date("2026-03-17"));
    expect(home.site?.id).toBe(org.siteA.id);
    // The fixture received its parts at site A the day before.
    expect(home.days).toEqual(["2026-03-16", "2026-03-15"]);
    expect(home.day?.date).toBe("2026-03-16");
    const slots = Object.fromEntries(home.cast.map((c) => [c.id, c.slot]));
    expect(slots[org.technician.userId!]).toBe("TECHNICIAN");
    expect(slots[org.advisor.userId!]).toBe("SERVICE_ADVISOR");
    expect(slots[org.workshopManager.userId!]).toBe("SERVICE_MANAGER");
  });

  it("feeds live mode from a cursor: only this site, and what was written since", async () => {
    const start = await asA(org.workshopManager, (ctx) => getMiniatureSince(ctx, null));
    expect(start.scenes).toEqual([]);
    expect(start.snapshot).not.toBeNull();

    const ro = await workshopDay();
    await at(SYSTEM_ACTOR, org.siteB.id, (ctx) => createCustomer(ctx, { kind: "INDIVIDUAL", firstName: "Léa", lastName: "Durand" }));
    const next = await asA(org.workshopManager, (ctx) => getMiniatureSince(ctx, start.cursor));
    // The look-back also returns the fixture's parts receipt; the screen skips what predates going live.
    const played = next.scenes.filter((s) => s.at > start.cursor);
    expect(played.map((s) => s.kind)).toEqual(["CHECK_IN", "GENERIC", "CLOCK_ON", "CLOCK_OFF", "QC_READY", "RO_INVOICED"]);
    expect(played.every((s) => s.roId === ro.id)).toBe(true);
    expect(next.cursor > start.cursor).toBe(true);

    // Nothing new: the cursor stays; the look-back returns scenes the screen has already played.
    const again = await asA(org.workshopManager, (ctx) => getMiniatureSince(ctx, next.cursor));
    expect(again.cursor).toBe(next.cursor);
    expect(again.scenes.every((s) => next.scenes.some((n) => n.id === s.id))).toBe(true);
  });
});
