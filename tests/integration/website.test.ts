import { beforeEach, describe, expect, it } from "vitest";
import { runCommand, type Actor, type ServiceContext } from "@/lib/context";
import { ConflictError, ForbiddenError, ValidationError } from "@/lib/errors";
import { can } from "@/lib/rbac";
import { createLead, estimateMyCar, getLeadWebEnquiries, getMarketValuation, getQuoteFormData, getVehicleOnWebsite, getVoFormData, getWebsiteCar, getWebsiteListing, parseWebsiteFilters, purchaseVo, receiveWebEnquiry, repriceVo, reserveVehicle, setForSale, WEBSITE_ACTOR, type WebEnquiryInput } from "@/modules/sales";
import { db, makeActor, resetHandlers, resetWithSales, sys } from "./helpers";

const D = new Date("2026-03-16");
let org: Awaited<ReturnType<typeof resetWithSales>>;
let manager: Actor;
let sp1: Actor;
let sp2: Actor;

const as = <T>(actor: Actor, fn: (ctx: ServiceContext) => Promise<T>, businessDate = D) => runCommand({ actor, siteId: org.siteA.id, businessDate }, fn);
const web = <T>(fn: (ctx: ServiceContext) => Promise<T>, businessDate = D) => runCommand({ actor: WEBSITE_ACTOR, siteId: null, businessDate }, fn);
const listing = (actor: Actor, q: Record<string, string> = {}) => as(actor, (ctx) => getWebsiteListing(ctx, parseWebsiteFilters(q)));

beforeEach(async () => {
  resetHandlers();
  org = await resetWithSales();
  manager = await makeActor("SALES_MANAGER", org.siteA.id, "sm@t.test");
  sp1 = await makeActor("SALESPERSON", org.siteA.id, "sp1@t.test");
  sp2 = await makeActor("SALESPERSON", org.siteA.id, "sp2@t.test");
});

/** A used car bought from an auction at `siteId` on `bought`, then on sale from `on` (unless `on` is null). */
async function usedCar(vin: string, opts: { siteId?: string; priceCents?: number; bought?: Date; on?: Date | null; model?: string; registration?: string } = {}) {
  const bought = opts.bought ?? new Date("2026-03-01");
  const { vehicle } = await sys(
    (ctx) =>
      purchaseVo(ctx, {
        siteId: opts.siteId ?? org.siteA.id,
        source: "PROFESSIONAL",
        supplierId: org.auction.id,
        vatRegime: "STANDARD",
        priceCents: 1_100_000,
        vehicle: { vin, registration: opts.registration, make: "Renault", model: opts.model ?? "Captur", version: "Intens TCe 130", mileage: 42_000, fuel: "PETROL", firstRegistration: "2022-04-01" },
      }),
    bought,
  );
  if (opts.on !== null) await sys((ctx) => setForSale(ctx, vehicle.id, { listPriceCents: opts.priceCents ?? 1_590_000 }), opts.on ?? new Date("2026-03-02"));
  return vehicle;
}

const visitor = (extra: Partial<WebEnquiryInput> & Pick<WebEnquiryInput, "kind">): WebEnquiryInput => ({
  firstName: "Léa",
  lastName: "Morel",
  email: "Lea.Morel@Example.fr",
  phone: "06 11 22 33 44",
  ...extra,
});

const counts = async () => ({ customers: await db.customer.count(), leads: await db.lead.count(), enquiries: await db.webEnquiry.count(), vehicles: await db.vehicle.count() });

describe("the website reads the stock (D-096)", () => {
  it("lists every site's used cars on sale or reserved, with public facts only", async () => {
    const a = await usedCar("VF1AAAAA0N1000001");
    const b = await usedCar("VF1AAAAA0N1000002", { siteId: org.siteB.id });
    await usedCar("VF1AAAAA0N1000003", { on: null });
    const reserved = await usedCar("VF1AAAAA0N1000004");
    await sys((ctx) => reserveVehicle(ctx, { vehicleId: reserved.id, customerId: org.customer.id }), D);

    const all = await listing(sp1);
    expect(all.total).toBe(3);
    expect(all.cars.map((c) => c.id).sort()).toEqual([a.id, b.id, reserved.id].sort());
    expect(all.cars.find((c) => c.id === reserved.id)?.reserved).toBe(true);
    expect(JSON.stringify(all)).not.toMatch(/stockValue|cost|margin|vin/i);
    expect(all.cars[0].reference).toMatch(/^(NTE|REN)-\d{6}$/);
    expect((await listing(sp1, { site: org.siteB.id })).cars.map((c) => c.id)).toEqual([b.id]);
    expect((await listing(sp1, { maxPrice: "1000" })).total).toBe(0);
    expect(all.makes).toEqual([{ value: "Renault", count: 3 }]);
  });

  it("shows a price cut, a new arrival, the monthly payment and the market position", async () => {
    const old = await usedCar("VF1AAAAA0N1000005", { on: new Date("2026-03-02"), priceCents: 1_690_000 });
    await as(manager, (ctx) => repriceVo(ctx, old.id, { listPriceCents: "15 990", reason: "Ageing review" }), new Date("2026-03-09"));
    const fresh = await usedCar("VF1AAAAA0N1000006", { bought: new Date("2026-03-10"), on: new Date("2026-03-12") });

    const cars = (await listing(sp1)).cars;
    const cut = cars.find((c) => c.id === old.id)!;
    expect(cut).toMatchObject({ listPriceCents: 1_599_000, newArrival: false, priceDrop: { oldPriceCents: 1_690_000, dropCents: 91_000 } });
    expect(cars.find((c) => c.id === fresh.id)).toMatchObject({ newArrival: true, priceDrop: null });

    const advert = await as(sp1, (ctx) => getWebsiteCar(ctx, old.id));
    expect(advert.finance.monthlyCents).toBe(cut.monthlyCents);
    expect(advert.finance.depositCents).toBe(159_900);
    const market = await as(manager, (ctx) => getMarketValuation(ctx, { make: "Renault", model: "Captur", firstRegistration: "2022-04-01", mileage: "42000", fuel: "PETROL" }));
    expect(advert.car.market.marketCents).toBe(market.retailCents);
    expect(advert.similar.map((c) => c.id)).toEqual([fresh.id]);
    expect(advert.canOpenInDms).toBe(true);
    await expect(as(sp1, (ctx) => getWebsiteCar(ctx, "nope"))).rejects.toThrow();
  });
});

describe("enquiries into the CRM", () => {
  it("turns a new visitor into a customer and a web lead for the least busy salesperson, in one transaction", async () => {
    const car = await usedCar("VF1AAAAA0N1000007", { registration: "GA-123-BC" });
    await as(sp1, (ctx) => createLead(ctx, { siteId: org.siteA.id, customerId: org.customer.id, source: "WALK_IN", interest: "VO" }));

    const res = await web((ctx) => receiveWebEnquiry(ctx, visitor({ kind: "TEST_DRIVE", vehicleId: car.id, message: "Saturday morning?", consentEmail: "on", consentSms: true })));
    expect(res).toMatchObject({ newCustomer: true, enquiry: { number: "NTE-DW-2026-00001" }, lead: { joined: false }, salesperson: { lastName: "SALESPERSON" } });

    const customer = await db.customer.findUniqueOrThrow({ where: { id: res.customerId } });
    expect(customer).toMatchObject({ kind: "INDIVIDUAL", email: "lea.morel@example.fr", consentEmail: true, consentSms: true, consentPhone: false, homeSiteId: org.siteA.id });
    const lead = await db.lead.findUniqueOrThrow({ where: { id: res.lead.id } });
    expect(lead).toMatchObject({ source: "WEB", interest: "VO", stage: "NEW", siteId: org.siteA.id, salespersonId: sp2.userId });
    expect(lead.description).toBe("Website test drive request: Renault Captur Intens TCe 130 (GA-123-BC)");
    const enquiry = await db.webEnquiry.findUniqueOrThrow({ where: { id: res.enquiry.id } });
    expect(enquiry).toMatchObject({ kind: "TEST_DRIVE", vehicleId: car.id, leadId: lead.id, customerId: customer.id, newCustomer: true, message: "Saturday morning?", receivedOn: D });

    const audit = await db.auditLog.findFirstOrThrow({ where: { action: "web_enquiry.receive" } });
    expect(audit).toMatchObject({ entityType: "Lead", entityId: lead.id, siteId: org.siteA.id, userId: null });
    const event = await db.domainEvent.findFirstOrThrow({ where: { type: "WebEnquiryReceived" } });
    expect(event.aggregateId).toBe(lead.id);
    const created = await db.auditLog.findFirstOrThrow({ where: { action: "customer.create", entityId: customer.id } });
    expect(new Set([audit.txId, event.txId, created.txId]).size).toBe(1);

    const onLead = await as(sp2, (ctx) => getLeadWebEnquiries(ctx, lead.id));
    expect(onLead).toHaveLength(1);
    expect(onLead[0]).toMatchObject({ vehicleOnline: true, canBuyOwnVehicle: false, vehicle: { id: car.id } });
    const onCar = await as(sp1, (ctx) => getVehicleOnWebsite(ctx, car.id));
    expect(onCar).toMatchObject({ online: true, reason: null, enquiries: [{ number: "NTE-DW-2026-00001", lead: { id: lead.id } }] });
  });

  it("finds a returning visitor by email and adds the enquiry to their open lead", async () => {
    const a = await usedCar("VF1AAAAA0N1000008");
    const b = await usedCar("VF1AAAAA0N1000009", { model: "Clio" });
    const first = await web((ctx) => receiveWebEnquiry(ctx, visitor({ kind: "INFORMATION", vehicleId: a.id })));
    const before = await counts();
    const again = await web((ctx) => receiveWebEnquiry(ctx, visitor({ kind: "CALLBACK", vehicleId: b.id, email: "LEA.MOREL@example.fr", consentPhone: "on" })));
    expect(again).toMatchObject({ newCustomer: false, customerId: first.customerId, lead: { id: first.lead.id, joined: true }, enquiry: { number: "NTE-DW-2026-00002" } });
    expect(await counts()).toEqual({ ...before, enquiries: before.enquiries + 1 });
    // The known customer's record is not changed: the new consent stays on the enquiry.
    expect((await db.customer.findUniqueOrThrow({ where: { id: first.customerId } })).consentPhone).toBe(false);
    expect((await db.webEnquiry.findUniqueOrThrow({ where: { id: again.enquiry.id } })).consentPhone).toBe(true);
  });

  it("refuses a car that is no longer on sale, and writes nothing", async () => {
    const notYet = await usedCar("VF1AAAAA0N1000010", { on: null });
    const before = await counts();
    await expect(web((ctx) => receiveWebEnquiry(ctx, visitor({ kind: "INFORMATION", vehicleId: notYet.id })))).rejects.toBeInstanceOf(ConflictError);
    await expect(web((ctx) => receiveWebEnquiry(ctx, visitor({ kind: "INFORMATION", vehicleId: "missing" })))).rejects.toBeInstanceOf(ConflictError);
    await expect(web((ctx) => receiveWebEnquiry(ctx, visitor({ kind: "CALLBACK", vehicleId: notYet.id, phone: "" })))).rejects.toBeInstanceOf(ValidationError);
    expect(await counts()).toEqual(before);
    expect(await as(sp1, (ctx) => getVehicleOnWebsite(ctx, notYet.id))).toMatchObject({ online: false, reason: "NOT_ON_SALE", car: null });
  });

  it("sell your car: values it like the trade-in feed, registers it, and gives a seller to the sales manager", async () => {
    const car = { make: "Peugeot", model: "208", version: "Active 1.2 PureTech 75", firstRegistration: "2020-06-15", mileage: "61000", fuel: "PETROL", registration: "fb-456-gh", vin: "vf3aaaaa0l9999999" };
    const estimate = await web((ctx) => estimateMyCar(ctx, car));
    const feed = await as(manager, (ctx) => getMarketValuation(ctx, car));
    expect(estimate).toEqual({ estimateCents: feed.estimateCents, lowCents: feed.lowCents, highCents: feed.highCents });
    expect(feed.fromCatalogue).toBe(true);

    const res = await web((ctx) => receiveWebEnquiry(ctx, visitor({ kind: "SELL_MY_CAR", siteId: org.siteA.id, plan: "SELL_ONLY", car })));
    expect(res.estimate).toEqual(estimate);
    const own = await db.vehicle.findUniqueOrThrow({ where: { id: res.ownVehicleId! } });
    const peugeot = await db.brand.findFirstOrThrow({ where: { name: "Peugeot" } });
    expect(own).toMatchObject({ vin: "VF3AAAAA0L9999999", registration: "FB-456-GH", stockType: "NONE", status: "CUSTOMER", ownerCustomerId: res.customerId, mileage: 61_000, brandId: peugeot.id });
    const lead = await db.lead.findUniqueOrThrow({ where: { id: res.lead.id } });
    expect(lead).toMatchObject({ interest: "VO", salespersonId: manager.userId });
    expect(lead.description).toBe("Website sell my car: Peugeot 208, 2020, 61,000 km (sell only)");
    expect(await db.webEnquiry.findUniqueOrThrow({ where: { id: res.enquiry.id } })).toMatchObject({ plan: "SELL_ONLY", estimateCents: estimate.estimateCents, carVin: "VF3AAAAA0L9999999", ownVehicleId: own.id });

    expect((await as(manager, (ctx) => getQuoteFormData(ctx, lead.id))).ownCars.map((c) => c.id)).toEqual([own.id]);
    expect((await as(manager, (ctx) => getVoFormData(ctx, { sellerId: res.customerId, vehicleId: own.id }))).prefill?.vehicle.vin).toBe(own.vin);
    expect((await as(manager, (ctx) => getLeadWebEnquiries(ctx, lead.id)))[0].canBuyOwnVehicle).toBe(true);
    expect((await as(sp1, (ctx) => getLeadWebEnquiries(ctx, lead.id)))[0].canBuyOwnVehicle).toBe(false);

    // A VIN the DMS already knows as someone else's car is not taken over; a new car means a VN lead.
    const before = await counts();
    const replace = await web((ctx) => receiveWebEnquiry(ctx, visitor({ kind: "SELL_MY_CAR", siteId: org.siteA.id, plan: "REPLACE_NEW", email: "other@example.fr", car })));
    expect(replace.ownVehicleId).toBeNull();
    expect(await counts()).toMatchObject({ vehicles: before.vehicles, leads: before.leads + 1 });
    expect(await db.lead.findUniqueOrThrow({ where: { id: replace.lead.id } })).toMatchObject({ interest: "VN" });
    await expect(web((ctx) => estimateMyCar(ctx, { ...car, firstRegistration: "2026-04-01" }))).rejects.toBeInstanceOf(ValidationError);
  });

  it("starts the quote on the enquired car while it is free", async () => {
    const car = await usedCar("VF1AAAAA0N1000011");
    const res = await web((ctx) => receiveWebEnquiry(ctx, visitor({ kind: "INFORMATION", vehicleId: car.id })));
    expect((await as(sp2, (ctx) => getQuoteFormData(ctx, res.lead.id))).enquiredVehicleId).toBe(car.id);
    await sys((ctx) => reserveVehicle(ctx, { vehicleId: car.id, customerId: org.customer.id }), D);
    expect((await as(sp2, (ctx) => getQuoteFormData(ctx, res.lead.id))).enquiredVehicleId).toBeNull();
  });

  it("lets the website enquire, and nothing more", async () => {
    const car = await usedCar("VF1AAAAA0N1000012");
    await expect(web((ctx) => setForSale(ctx, car.id, { listPriceCents: 1_000_000 }))).rejects.toBeInstanceOf(ForbiddenError);
    expect(can(WEBSITE_ACTOR.permissions, "sales.quote", "create", org.siteA.id)).toBe(false);
    expect(can(WEBSITE_ACTOR.permissions, "sales.lead", "create", org.siteB.id)).toBe(true);
  });
});
