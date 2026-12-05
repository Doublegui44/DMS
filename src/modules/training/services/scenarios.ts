/**
 * The records a mission starts from (D-089). Each script creates the trainee's own customer, car,
 * lead or repair order through the other modules' public services, flagged as training data, and
 * returns the bindings the mission's steps refer to (`$customer`, `$lead`, `$ro`…).
 */
import { runCommand, SYSTEM_ACTOR, type Actor, type ServiceContext } from "@/lib/context";
import { addDays, isoDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { ConflictError } from "@/lib/errors";
import type { RoleKey } from "@/modules/admin";
import { createCustomer, createVehicle, generateFrenchPlate, generateVin, type CustomerInput } from "@/modules/core";
import { createAndIssueInvoice, ensurePeriod } from "@/modules/accounting";
import { createPurchaseOrder, receivePurchaseOrder, recordSupplierInvoice, sendPurchaseOrder } from "@/modules/parts";
import { createLead, createQuote, orderForStock, purchaseVo, submitQuote } from "@/modules/sales";
import { rng, type Rng } from "@/modules/simulation";
import { addJob, addLabourLine, checkIn, invoiceRepairOrder, qualityCheck } from "@/modules/workshop";
import type { SetupScript } from "../domain/curriculum";
import { runColleague } from "./colleagues";
import { colleagueFor, holdsRole } from "./shared";

export interface SetupEnv {
  siteId: string;
  /** The trainee, signed in. */
  trainee: Actor;
  seed: string;
}

type Bindings = Record<string, string>;

/** Run one step as `actor` (its own transaction), on another business day if given. */
const as = <T>(actor: Actor, siteId: string, fn: (ctx: ServiceContext) => Promise<T>, businessDate?: Date) => runCommand({ actor, siteId, businessDate }, fn);

/** Units of a part a site can still sell (on hand less reserved). */
const free = (item: { qtyOnHand: unknown; qtyReserved: unknown }) => Number(item.qtyOnHand) - Number(item.qtyReserved);

/** Parts on an order not yet fully received, at a site. */
async function onOrderPartIds(siteId: string): Promise<Set<string>> {
  const lines = await db.purchaseOrderLine.findMany({ where: { purchaseOrder: { siteId, status: { in: ["DRAFT", "SENT", "PARTIAL"] } } }, select: { partId: true } });
  return new Set(lines.map((l) => l.partId));
}

/** A part the site stocks and can sell today (active, not replaced), with at least `min` units free. */
async function sellablePart(siteId: string, min: number, max = Infinity) {
  const ordered = await onOrderPartIds(siteId);
  const items = await db.stockItem.findMany({
    where: { siteId, qtyOnHand: { gte: min }, part: { active: true, unit: "EA", replacedBy: null } },
    include: { part: { select: { id: true, partNumber: true, supplierId: true } } },
    orderBy: [{ qtyOnHand: "asc" }, { part: { partNumber: "asc" } }],
    take: 500,
  });
  return items.find((i) => free(i) >= min && free(i) <= max && !ordered.has(i.partId)) ?? null;
}

/** The trainee when they hold the role, else the site's colleague who does. */
async function doer(env: SetupEnv, role: RoleKey): Promise<Actor> {
  if (await holdsRole(env.trainee.userId, role, env.siteId)) return env.trainee;
  const colleague = await colleagueFor(role, env.siteId);
  if (!colleague) throw new ConflictError(`Nobody holds the ${role} role at this site`);
  return colleague;
}

async function uniqueVin(rand: Rng, wmi: string, yearCode: string): Promise<string> {
  for (;;) {
    const vin = generateVin(wmi, rand, yearCode);
    if (!(await db.vehicle.findUnique({ where: { vin }, select: { id: true } }))) return vin;
  }
}

async function uniquePlate(rand: Rng): Promise<string> {
  for (;;) {
    const plate = generateFrenchPlate(rand);
    if (!(await db.vehicle.findFirst({ where: { registration: plate }, select: { id: true } }))) return plate;
  }
}

/** A brand the site sells (by preference the one named), with a model of its catalogue. */
async function siteBrand(siteId: string, preferred?: string) {
  const brands = await db.siteBrand.findMany({ where: { siteId }, include: { brand: { include: { catalogueModels: { where: { active: true }, include: { versions: { where: { active: true }, take: 1 } }, orderBy: { name: "asc" } } } } } });
  const all = brands.map((b) => b.brand).filter((b) => b.catalogueModels.some((m) => m.versions.length));
  const brand = all.find((b) => b.name === preferred) ?? all[0];
  if (!brand) throw new ConflictError("This site sells no make with a catalogue");
  const model = brand.catalogueModels.find((m) => m.versions.length)!;
  return { brand, model, version: model.versions[0] };
}

async function trainingCustomer(ctx: ServiceContext, env: SetupEnv, input: Omit<CustomerInput, "homeSiteId" | "countryCode">) {
  return createCustomer(ctx, { ...input, homeSiteId: env.siteId, countryCode: "FR", notes: "Training customer" }, { isTraining: true });
}

async function customerCar(
  ctx: ServiceContext,
  rand: Rng,
  car: { ownerId: string; brandId: string | null; wmi: string; make: string; model: string; version: string; years: number; mileage: number; fuel: "PETROL" | "DIESEL" | "HYBRID" },
) {
  const firstRegistration = addDays(ctx.businessDate, -Math.round(car.years * 365));
  return createVehicle(ctx, {
    vin: await uniqueVin(rand, car.wmi, "L"),
    registration: await uniquePlate(rand),
    brandId: car.brandId,
    make: car.make,
    model: car.model,
    version: car.version,
    firstRegistration: isoDate(firstRegistration),
    mileage: car.mileage,
    fuel: car.fuel,
    stockType: "NONE",
    status: "CUSTOMER",
    ownerCustomerId: car.ownerId,
  });
}

/**
 * A colleague's quote on a new car in stock, with a discount waiting for a manager: `bp` of the list
 * price (above 5 % the sales manager decides, above 10 % the dealer principal).
 */
async function discountQuote(env: SetupEnv, bp: number, person: { title: "Mr" | "Mrs"; firstName: string; lastName: string; phone: string; city: string; wish: string }) {
  const role: RoleKey = "SALESPERSON";
  const seller = (await colleagueFor(role, env.siteId, env.trainee.userId)) ?? (await colleagueFor(role, env.siteId));
  if (!seller) throw new ConflictError(`Nobody holds the ${role} role at this site`);
  const car = await db.vehicle.findFirst({
    where: {
      siteId: env.siteId,
      stockType: "VN",
      status: "IN_STOCK",
      stockInDate: { not: null },
      listPriceCents: { gt: 0 },
      reservations: { none: { status: "ACTIVE" } },
      salesOrders: { none: { status: { in: ["CONFIRMED", "INVOICED"] } } },
    },
    orderBy: [{ listPriceCents: "desc" }, { vin: "asc" }],
    select: { id: true, listPriceCents: true },
  });
  if (!car?.listPriceCents) throw new ConflictError("No new car is in stock at this site");
  const lead = await as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
    const customer = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: person.title, firstName: person.firstName, lastName: person.lastName, phone: person.phone, city: person.city });
    return createLead(ctx, { siteId: env.siteId, customerId: customer.id, salespersonId: seller.userId, source: "WALK_IN", interest: "VN", description: person.wish });
  });
  const quote = await as(seller, env.siteId, async (ctx) => {
    const created = await createQuote(ctx, { leadId: lead.id, vehicleId: car.id, discountInclVatCents: Math.round((car.listPriceCents! * bp) / 10_000) });
    return submitQuote(ctx, created.id);
  });
  if (quote.status !== "PENDING_APPROVAL") throw new ConflictError("This quote is not waiting for approval");
  return { customer: lead.customerId, lead: lead.id, quote: quote.id, quoteNumber: quote.number, vehicle: car.id };
}

/** Check a customer's car in as the advisor, with the jobs `fill` adds. */
async function checkedIn(env: SetupEnv, made: { customer: string; car: string }, input: { mileageIn: number; signedBy: string; concern: string }, fill: (ctx: ServiceContext, roId: string, firstJobId: string) => Promise<void>) {
  const advisor = await doer(env, "SERVICE_ADVISOR");
  const ro = await as(advisor, env.siteId, async (ctx) => {
    const opened = await checkIn(ctx, { siteId: env.siteId, customerId: made.customer, vehicleId: made.car, fuelLevelPct: 50, damages: [], ...input });
    const first = await ctx.tx.roJob.findFirstOrThrow({ where: { roId: opened.id }, orderBy: { lineNo: "asc" } });
    await fill(ctx, opened.id, first.id);
    return opened;
  });
  return { advisor, ro };
}

const SCRIPTS: Record<SetupScript, (env: SetupEnv, rand: Rng) => Promise<Bindings>> = {
  /** A car sold and delivered at the site, from the seeded history. */
  async deliveredOrder(env) {
    const order = await db.salesOrder.findFirst({
      where: { siteId: env.siteId, status: "DELIVERED", invoiceId: { not: null }, customer: { isTraining: false } },
      orderBy: [{ deliveredOn: "desc" }, { number: "desc" }],
      select: { id: true, invoiceId: true, vehicleId: true, customerId: true },
    });
    if (!order) throw new ConflictError("No car has been delivered at this site yet");
    const invoiced = await db.domainEvent.findFirst({ where: { type: "SalesOrderInvoiced", aggregateId: order.id }, select: { txId: true } });
    return {
      order: order.id,
      invoice: order.invoiceId!,
      vehicle: order.vehicleId,
      customer: order.customerId,
      ...(invoiced?.txId ? { invoiceTx: invoiced.txId.toString() } : {}),
    };
  },

  /** Claire Moreau walks in for a family SUV and would trade in her 2017 Clio. */
  async newCarLead(env, rand) {
    const seller = await doer(env, "SALESPERSON");
    const renault = await db.brand.findFirst({ where: { name: "Renault" } });
    return as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const customer = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: "Mrs", firstName: "Claire", lastName: "Moreau", phone: "06 12 48 30 75", city: "Nantes", consentEmail: true });
      const car = await customerCar(ctx, rand, { ownerId: customer.id, brandId: renault?.id ?? null, wmi: renault?.wmi ?? "VF1", make: "Renault", model: "Clio", version: "TCe 90 Intens", years: 8.5, mileage: 85_400, fuel: "PETROL" });
      const lead = await createLead(ctx, { siteId: env.siteId, customerId: customer.id, salespersonId: seller.userId, source: "WALK_IN", interest: "VN", description: "Family SUV, hybrid if possible. Would trade in her 2017 Clio." });
      return { customer: customer.id, ownCar: car.id, lead: lead.id };
    });
  },

  /** Thomas Girard looks for a first car for his daughter, around €15,000. */
  async usedCarLead(env) {
    const seller = await doer(env, "SALESPERSON");
    const forSale = await db.vehicle.count({ where: { siteId: env.siteId, stockType: "VO", status: "FOR_SALE" } });
    if (!forSale) throw new ConflictError("No used car is for sale at this site");
    return as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const customer = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: "Mr", firstName: "Thomas", lastName: "Girard", phone: "06 33 71 09 52", city: "Nantes" });
      const lead = await createLead(ctx, { siteId: env.siteId, customerId: customer.id, salespersonId: seller.userId, source: "PHONE", interest: "VO", description: "First car for his daughter, budget around €15,000." });
      return { customer: customer.id, lead: lead.id };
    });
  },

  /** Sophie Garnier phones: her 308 is due its 60,000 km service and the brakes squeak. */
  async serviceCustomer(env, rand) {
    const peugeot = await db.brand.findFirst({ where: { name: "Peugeot" } });
    return as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const customer = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: "Mrs", firstName: "Sophie", lastName: "Garnier", phone: "07 81 25 64 13", city: "Nantes", consentSms: true });
      const car = await customerCar(ctx, rand, { ownerId: customer.id, brandId: peugeot?.id ?? null, wmi: peugeot?.wmi ?? "VF3", make: "Peugeot", model: "308", version: "1.2 PureTech 130 Allure", years: 5.5, mileage: 58_200, fuel: "PETROL" });
      return { customer: customer.id, car: car.id };
    });
  },

  /** Julien Petit's car, a year old, is in for its first service; its screen goes black. */
  async warrantyCar(env, rand) {
    const { brand, model, version } = await siteBrand(env.siteId);
    const advisor = await doer(env, "SERVICE_ADVISOR");
    const made = await as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const customer = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: "Mr", firstName: "Julien", lastName: "Petit", phone: "06 52 17 88 40", city: "Nantes" });
      const car = await customerCar(ctx, rand, { ownerId: customer.id, brandId: brand.id, wmi: brand.wmi ?? "VF3", make: brand.name, model: model.name, version: version.name, years: 1.2, mileage: 18_600, fuel: "HYBRID" });
      return { customer: customer.id, car: car.id };
    });
    const ro = await as(advisor, env.siteId, async (ctx) => {
      const opened = await checkIn(ctx, {
        siteId: env.siteId,
        customerId: made.customer,
        vehicleId: made.car,
        mileageIn: 18_600,
        fuelLevelPct: 50,
        damages: [],
        signedBy: "Julien Petit",
        concern: "First annual service",
      });
      const first = await ctx.tx.roJob.findFirstOrThrow({ where: { roId: opened.id }, orderBy: { lineNo: "asc" } });
      await addLabourLine(ctx, opened.id, first.id, { operationCode: "OIL-SVC" });
      return opened;
    });
    return { ...made, ro: ro.id };
  },

  /** Marc Leroy's 208 is checked in for grinding front brakes; the job waits on the clocking board. */
  async technicianJob(env, rand) {
    const peugeot = await db.brand.findFirst({ where: { name: "Peugeot" } });
    const advisor = await doer(env, "SERVICE_ADVISOR");
    const made = await as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const customer = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: "Mr", firstName: "Marc", lastName: "Leroy", phone: "06 74 21 39 58", city: "Nantes" });
      const car = await customerCar(ctx, rand, { ownerId: customer.id, brandId: peugeot?.id ?? null, wmi: peugeot?.wmi ?? "VF3", make: "Peugeot", model: "208", version: "1.2 PureTech 100 Active", years: 6.2, mileage: 74_300, fuel: "PETROL" });
      return { customer: customer.id, car: car.id };
    });
    const ro = await as(advisor, env.siteId, async (ctx) => {
      const opened = await checkIn(ctx, {
        siteId: env.siteId,
        customerId: made.customer,
        vehicleId: made.car,
        mileageIn: 74_300,
        fuelLevelPct: 40,
        damages: [],
        signedBy: "Marc Leroy",
        concern: "Front brakes grind when braking",
      });
      const first = await ctx.tx.roJob.findFirstOrThrow({ where: { roId: opened.id }, orderBy: { lineNo: "asc" } });
      await addLabourLine(ctx, opened.id, first.id, { operationCode: "BRK-PADS-F" });
      return opened;
    });
    return { ...made, ro: ro.id, roNumber: ro.number };
  },

  /** Garage des Lilas, a trade customer on 30 days, asks for brake pads by an old part number. */
  async tradeCustomer(env) {
    return as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const links = await ctx.tx.partSupersession.findMany({
        where: { effectiveOn: { lte: ctx.businessDate }, newPart: { active: true, unit: "EA", replacedBy: null } },
        include: { oldPart: { select: { partNumber: true } }, newPart: { select: { id: true, partNumber: true } } },
        orderBy: { oldPart: { partNumber: "asc" } },
      });
      const items = await ctx.tx.stockItem.findMany({ where: { siteId: env.siteId, partId: { in: links.map((l) => l.newPart.id) } } });
      const link = links.find((l) => items.some((i) => i.partId === l.newPart.id && free(i) >= 2));
      if (!link) throw new ConflictError("No replaced part is in stock at this site");
      const item = items.find((i) => i.partId === link.newPart.id)!;
      const customer = await trainingCustomer(ctx, env, {
        kind: "COMPANY",
        companyName: "Garage des Lilas",
        firstName: "Bruno",
        lastName: "Lambert",
        phone: "02 40 63 18 27",
        city: "Rezé",
        priceClass: "TRADE",
        paymentTermsDays: 30,
      });
      return { customer: customer.id, oldNumber: link.oldPart.partNumber, newNumber: link.newPart.partNumber, stockItem: item.id };
    });
  },

  /** A part the site keeps only one or two of, with no order on the way. */
  async reorderPart(env) {
    const item = (await sellablePart(env.siteId, 1, 2)) ?? (await sellablePart(env.siteId, 1));
    if (!item) throw new ConflictError("No part is in stock at this site");
    return { item: item.id, part: item.partId, partNumber: item.part.partNumber, supplier: item.part.supplierId };
  },

  /** Transports Ménard, a company on 30 days, was invoiced three weeks ago for its vans' service. */
  async companyInvoice(env) {
    const made = await as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const customer = await trainingCustomer(ctx, env, {
        kind: "COMPANY",
        companyName: "Transports Ménard",
        firstName: "Hélène",
        lastName: "Ménard",
        phone: "02 40 89 52 16",
        city: "Saint-Herblain",
        paymentTermsDays: 30,
      });
      // Three weeks back when that month is still open, so the ageing shows it on its way to due.
      const back = addDays(ctx.businessDate, -21);
      return { customer: customer.id, issueOn: (await ensurePeriod(ctx.tx, back)).status === "LOCKED" ? undefined : back };
    });
    const invoice = await as(
      SYSTEM_ACTOR,
      env.siteId,
      (ctx) =>
        createAndIssueInvoice(
          ctx,
          {
            siteId: env.siteId,
            customerId: made.customer,
            notes: "Fleet service — three vans",
            lines: [{ label: "Fleet service: oil and filters, three vans", quantity: 3, unitPriceExclVatCents: 18_500, departmentCode: "WORKSHOP", revenueKey: "REVENUE_LABOUR" }],
          },
          { trusted: true },
        ),
      made.issueOn,
    );
    if (!invoice.journalEntryId) throw new ConflictError("The invoice posted no entry");
    return { customer: made.customer, invoice: invoice.id, entry: invoice.journalEntryId };
  },

  /** Parts ordered, delivered and invoiced by the supplier: the invoice is matched and waits to be paid. */
  async supplierInvoice(env) {
    const item = await sellablePart(env.siteId, 0);
    if (!item) throw new ConflictError("No part is in stock at this site");
    const buyer = await doer(env, "PARTS_MANAGER");
    const invoice = await as(buyer, env.siteId, async (ctx) => {
      const po = await createPurchaseOrder(ctx, { siteId: env.siteId, supplierId: item.part.supplierId, kind: "STOCK", lines: [{ partNumber: item.part.partNumber, qty: 4 }] });
      await sendPurchaseOrder(ctx, po.id);
      const [line] = await ctx.tx.purchaseOrderLine.findMany({ where: { purchaseOrderId: po.id } });
      await receivePurchaseOrder(ctx, po.id, { deliveryNote: "BL-TRAINING", lines: [{ poLineId: line.id, qty: "4" }] });
      const [received] = await ctx.tx.goodsReceiptLine.findMany({ where: { receipt: { purchaseOrderId: po.id } } });
      return recordSupplierInvoice(ctx, {
        siteId: env.siteId,
        supplierId: item.part.supplierId,
        supplierReference: `FAC-${po.number.slice(-5)}`,
        invoiceDate: isoDate(ctx.businessDate),
        lines: [{ receiptLineId: received.id, qty: "4" }],
      });
    });
    if (invoice.status !== "MATCHED") throw new ConflictError("The supplier invoice is not matched");
    return { supplier: item.part.supplierId, supplierInvoice: invoice.id };
  },
  /** A colleague's quote at 8 % off waits for the sales manager. */
  async pendingDiscount(env) {
    return discountQuote(env, 800, { title: "Mr", firstName: "Antoine", lastName: "Rousseau", phone: "06 41 87 20 36", city: "Nantes", wish: "Replaces his company car; asks for a strong discount." });
  },

  /** A colleague's quote at 12 % off: beyond the sales manager, it waits for the dealer principal. */
  async bigDiscount(env) {
    return discountQuote(env, 1_200, { title: "Mrs", firstName: "Isabelle", lastName: "Perrin", phone: "06 28 54 71 93", city: "Nantes", wish: "Comparing with a competitor's offer; wants an answer today." });
  },

  /** Nicolas Fabre sells his 3008 privately: the dealer can buy it for its used-car stock. */
  async privateSeller(env, rand) {
    const peugeot = await db.brand.findFirst({ where: { name: "Peugeot" } });
    return as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const seller = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: "Mr", firstName: "Nicolas", lastName: "Fabre", phone: "06 19 63 48 25", city: "Nantes" });
      const car = await customerCar(ctx, rand, { ownerId: seller.id, brandId: peugeot?.id ?? null, wmi: peugeot?.wmi ?? "VF3", make: "Peugeot", model: "3008", version: "1.5 BlueHDi 130 Allure", years: 6.5, mileage: 78_000, fuel: "DIESEL" });
      return { seller: seller.id, car: car.id };
    });
  },

  /** A new car ordered for stock weeks ago: the plant has built it and it waits for its truck. */
  async builtFactoryOrder(env) {
    const { version } = await siteBrand(env.siteId);
    const today = await as(SYSTEM_ACTOR, env.siteId, async (ctx) => ctx.businessDate);
    const fo = await as(SYSTEM_ACTOR, env.siteId, (ctx) => orderForStock(ctx, { siteId: env.siteId, catalogueVersionId: version.id, colour: "Pearl white" }), addDays(today, -Math.max(1, version.leadTimeDays - 2)));
    return { car: fo.vehicleId, foNumber: fo.number };
  },

  /** Élodie Marchand's Clio had its service; the technician has finished and the car waits for QC. */
  async qcJob(env, rand) {
    const renault = await db.brand.findFirst({ where: { name: "Renault" } });
    const made = await as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const customer = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: "Mrs", firstName: "Élodie", lastName: "Marchand", phone: "06 85 32 14 70", city: "Nantes" });
      const car = await customerCar(ctx, rand, { ownerId: customer.id, brandId: renault?.id ?? null, wmi: renault?.wmi ?? "VF1", make: "Renault", model: "Clio", version: "TCe 100 Evolution", years: 3.2, mileage: 41_500, fuel: "PETROL" });
      return { customer: customer.id, car: car.id };
    });
    const { ro } = await checkedIn(env, made, { mileageIn: 41_500, signedBy: "Élodie Marchand", concern: "40,000 km service" }, async (ctx, roId, jobId) => {
      await addLabourLine(ctx, roId, jobId, { operationCode: "OIL-SVC" });
    });
    await runColleague("technicianWork", "TECHNICIAN", { siteId: env.siteId, bindings: { ro: ro.id }, traineeId: env.trainee.userId });
    return { ...made, ro: ro.id, roNumber: ro.number };
  },

  /** The sales manager has just bought Sylvie Bernard's Captur: it waits at intake for its preparation. */
  async usedCarIntake(env, rand) {
    const renault = await db.brand.findFirst({ where: { name: "Renault" } });
    const buyer = await doer(env, "SALES_MANAGER");
    const made = await as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const seller = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: "Mrs", firstName: "Sylvie", lastName: "Bernard", phone: "06 47 91 26 58", city: "Nantes" });
      const car = await customerCar(ctx, rand, { ownerId: seller.id, brandId: renault?.id ?? null, wmi: renault?.wmi ?? "VF1", make: "Renault", model: "Captur", version: "1.3 TCe 140 Techno", years: 4.3, mileage: 52_300, fuel: "PETROL" });
      return { seller: seller.id, car };
    });
    const c = made.car;
    const bought = await as(buyer, env.siteId, (ctx) =>
      purchaseVo(ctx, {
        siteId: env.siteId,
        source: "PRIVATE",
        customerId: made.seller,
        priceCents: 1_420_000,
        vehicle: { vin: c.vin, registration: c.registration, brandId: c.brandId, make: c.make, model: c.model, version: c.version, firstRegistration: c.firstRegistration ? isoDate(c.firstRegistration) : null, mileage: c.mileage, fuel: c.fuel, co2: c.co2, powerHp: c.powerHp },
      }),
    );
    return { seller: made.seller, car: bought.vehicle.id, plate: c.registration ?? c.vin };
  },

  /** Camille Robin's young car came in for its service and a dead infotainment unit, fixed under warranty: the claim is with the OEM. */
  async submittedClaim(env, rand) {
    const { brand, model, version } = await siteBrand(env.siteId);
    const made = await as(SYSTEM_ACTOR, env.siteId, async (ctx) => {
      const customer = await trainingCustomer(ctx, env, { kind: "INDIVIDUAL", title: "Mrs", firstName: "Camille", lastName: "Robin", phone: "07 62 38 15 94", city: "Nantes" });
      const car = await customerCar(ctx, rand, { ownerId: customer.id, brandId: brand.id, wmi: brand.wmi ?? "VF3", make: brand.name, model: model.name, version: version.name, years: 1.1, mileage: 15_800, fuel: "HYBRID" });
      return { customer: customer.id, car: car.id };
    });
    const { advisor, ro } = await checkedIn(env, made, { mileageIn: 15_800, signedBy: "Camille Robin", concern: "First annual service; the infotainment screen stays black" }, async (ctx, roId, jobId) => {
      await addLabourLine(ctx, roId, jobId, { operationCode: "OIL-SVC" });
      const job = await addJob(ctx, roId, { description: "Infotainment screen stays black", payer: "WARRANTY" });
      await addLabourLine(ctx, roId, job.id, { label: "Diagnose and update the infotainment unit", centiHours: 100 });
    });
    await runColleague("technicianWork", "TECHNICIAN", { siteId: env.siteId, bindings: { ro: ro.id }, traineeId: env.trainee.userId });
    await as(advisor, env.siteId, async (ctx) => {
      await qualityCheck(ctx, ro.id, { pass: true });
      await invoiceRepairOrder(ctx, ro.id, { paymentMethod: "CARD" });
    });
    const claim = await db.warrantyClaim.findFirst({ where: { roId: ro.id, status: "SUBMITTED" }, select: { id: true, number: true } });
    if (!claim) throw new ConflictError("No warranty claim was submitted");
    return { ...made, ro: ro.id, claim: claim.id, claimNumber: claim.number };
  },
};

export async function runSetup(script: SetupScript, env: SetupEnv): Promise<Bindings> {
  return SCRIPTS[script](env, rng(env.seed));
}

export const SETUP_SCRIPTS = Object.keys(SCRIPTS) as SetupScript[];
