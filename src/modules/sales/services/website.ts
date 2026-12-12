import type { Actor, ServiceContext } from "@/lib/context";
import type { Tx } from "@/lib/db";
import { ConflictError, ValidationError } from "@/lib/errors";
import { buildPermissionSet, type Action } from "@/lib/rbac";
import { parseInput } from "@/lib/validation";
import { isoDate } from "@/lib/dates";
import { createCustomer, createVehicle, getSetting, nextDocumentNumber } from "@/modules/core";
import {
  DEFAULT_WEBSITE_SETTINGS,
  enquiryInterest,
  enquirySummary,
  isOnWebsite,
  routeEnquiry,
  type WebEnquiryKind,
  type WebsiteSettings,
} from "../domain/website";
import { sellCarInputSchema, webEnquiryInputSchema, type SellCarInput, type WebEnquiryInput } from "../schemas/sales";
import { createLead } from "./leads";
import { newPriceBook, valueCar, type CarValuation } from "./market";

declare module "@/lib/events" {
  interface DomainEventMap {
    WebEnquiryReceived: {
      enquiryId: string;
      number: string;
      leadId: string;
      customerId: string;
      vehicleId: string | null;
      ownVehicleId: string | null;
      kind: WebEnquiryKind;
      newCustomer: boolean;
    };
  }
}

const grant = (resource: string, ...actions: Action[]) => actions.map((action) => ({ resource, action }));

/**
 * The group's website (D-096) acts in the DMS as an integration, not as one of its users: it may
 * look at the stock and the CRM, register a visitor and the visitor's car, and open a lead, on every
 * site. Its rows show as "System" on timelines, like the seed's.
 */
export const WEBSITE_ACTOR: Actor = {
  userId: null,
  name: "Website",
  isSystem: false,
  permissions: buildPermissionSet([
    {
      siteId: null,
      permissions: [
        ...grant("customer", "view", "create"),
        ...grant("vehicle", "view", "create"),
        ...grant("sales.lead", "view", "create"),
        ...grant("sales.trade_in", "view"),
        ...grant("sales.vo_stock", "view"),
      ],
    },
  ]),
  siteIds: "ALL",
  roleKeys: ["WEBSITE"],
};

/** Who may use the website screens in the DMS: anyone who can see used cars. */
export const WEBSITE_GATE = { resource: "sales.vo_stock", action: "view" } as const;

/** Badges, financing example and market bands of the adverts (`sales.website` setting, per site). */
export function websiteSettings(tx: Tx, siteId: string | null): Promise<WebsiteSettings> {
  return getSetting(tx, "sales.website", siteId, DEFAULT_WEBSITE_SETTINGS);
}

const OPEN_STAGES = ["NEW", "CONTACTED", "QUOTED"] as const;

function notInFuture(date: Date, today: Date, field: string) {
  if (date > today) throw new ValidationError("The first registration cannot be in the future", { [field]: ["The first registration cannot be in the future"] });
}

/** "Sell your car", step 1: the market feed's trade value range (D-083). Reads only; nothing is saved. */
export async function estimateMyCar(ctx: ServiceContext, input: SellCarInput) {
  ctx.require("sales.trade_in", "view");
  const car = parseInput(sellCarInputSchema, input);
  notInFuture(car.firstRegistration, ctx.businessDate, "firstRegistration");
  const v = valueCar(await newPriceBook(ctx.tx), car, ctx.businessDate);
  return { estimateCents: v.estimateCents, lowCents: v.lowCents, highCents: v.highCents };
}

/**
 * An enquiry from the website, into the CRM in one transaction (D-096): the visitor becomes a
 * customer (or is found by email), "sell your car" registers the visitor's car and values it, and
 * the enquiry joins the visitor's open lead at that site or opens a web lead, given to a salesperson.
 */
export async function receiveWebEnquiry(ctx: ServiceContext, input: WebEnquiryInput) {
  const data = parseInput(webEnquiryInputSchema, input);
  const car = data.kind === "SELL_MY_CAR" ? data.car! : null;
  if (car) notInFuture(car.firstRegistration, ctx.businessDate, "car.firstRegistration");

  // An advert's enquiry goes to the car's site, and only while the car is still on the website.
  const vehicle =
    data.kind === "SELL_MY_CAR"
      ? null
      : await ctx.tx.vehicle.findUnique({
          where: { id: data.vehicleId! },
          select: { id: true, siteId: true, stockType: true, status: true, listPriceCents: true, make: true, model: true, version: true, registration: true },
        });
  if (data.kind !== "SELL_MY_CAR" && (!vehicle?.siteId || !isOnWebsite(vehicle))) throw new ConflictError("This car is no longer on sale");
  const site = await ctx.tx.site.findUnique({ where: { id: vehicle?.siteId ?? data.siteId! }, select: { id: true, code: true } });
  if (!site) throw new ValidationError("Choose a dealership", { siteId: ["Choose a dealership"] });
  ctx.require("sales.lead", "create", site.id);

  // The visitor: the customer with this email (the oldest if several), else a new one. A known
  // customer's record is left as it is: the consents ticked here stay on the enquiry.
  const existing = await ctx.tx.customer.findFirst({
    where: { email: { equals: data.email, mode: "insensitive" }, kind: { in: ["INDIVIDUAL", "COMPANY"] }, isTraining: false },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  const customerId =
    existing?.id ??
    (
      await createCustomer(ctx, {
        kind: "INDIVIDUAL",
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone ?? null,
        consentEmail: data.consentEmail,
        consentSms: data.consentSms,
        consentPhone: data.consentPhone,
        homeSiteId: site.id,
      })
    ).id;

  // Sell your car: the DMS values it, never the form, and registers it as the visitor's car when it
  // does not know its VIN, so the quote can take it in trade and the VO purchase form can buy it.
  let estimate: CarValuation | null = null;
  let ownVehicleId: string | null = null;
  if (car) {
    estimate = valueCar(await newPriceBook(ctx.tx), car, ctx.businessDate);
    if (car.vin) {
      const known = await ctx.tx.vehicle.findUnique({ where: { vin: car.vin }, select: { id: true, stockType: true, ownerCustomerId: true } });
      if (!known) {
        const plateTaken = car.registration ? await ctx.tx.vehicle.findUnique({ where: { registration: car.registration }, select: { id: true } }) : null;
        // One of the group's makes is tied to its brand, as a trade-in is.
        const brand = await ctx.tx.brand.findFirst({ where: { name: { equals: car.make, mode: "insensitive" } }, select: { id: true } });
        const registered = await createVehicle(ctx, {
          vin: car.vin,
          registration: plateTaken ? null : car.registration,
          brandId: brand?.id ?? null,
          make: car.make,
          model: car.model,
          version: car.version || car.model,
          firstRegistration: isoDate(car.firstRegistration),
          mileage: car.mileage,
          fuel: car.fuel,
          stockType: "NONE",
          status: "CUSTOMER",
          ownerCustomerId: customerId,
        });
        ownVehicleId = registered.id;
      } else if (known.stockType === "NONE" && known.ownerCustomerId === customerId) ownVehicleId = known.id;
    }
  }

  // The lead: the visitor's open lead at this site for the same kind of car, else a new web lead.
  const interest = enquiryInterest(data.plan);
  const open = await ctx.tx.lead.findFirst({
    where: { customerId, siteId: site.id, interest, stage: { in: [...OPEN_STAGES] } },
    orderBy: [{ openedOn: "desc" }, { createdAt: "desc" }],
    select: { id: true },
  });
  const leadId =
    open?.id ??
    (
      await createLead(ctx, {
        siteId: site.id,
        customerId,
        salespersonId: await routeTo(ctx, site.id, data.plan === "SELL_ONLY"),
        source: "WEB",
        interest,
        description: enquirySummary({
          kind: data.kind,
          vehicle,
          car: car && { make: car.make, model: car.model, year: car.firstRegistration.getUTCFullYear(), mileage: car.mileage },
          plan: data.plan,
        }),
      })
    ).id;

  const number = await nextDocumentNumber(ctx, { docType: "WEB_ENQUIRY", scope: site.id, sitePrefix: site.code });
  const enquiry = await ctx.tx.webEnquiry.create({
    data: {
      number,
      siteId: site.id,
      leadId,
      customerId,
      vehicleId: vehicle?.id ?? null,
      ownVehicleId,
      kind: data.kind,
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone ?? null,
      message: data.message ?? null,
      consentEmail: data.consentEmail,
      consentSms: data.consentSms,
      consentPhone: data.consentPhone,
      newCustomer: !existing,
      plan: data.plan ?? null,
      carMake: car?.make ?? null,
      carModel: car?.model ?? null,
      carVersion: car?.version || null,
      carFirstRegistration: car?.firstRegistration ?? null,
      carMileage: car?.mileage ?? null,
      carFuel: car?.fuel ?? null,
      carRegistration: car?.registration ?? null,
      carVin: car?.vin ?? null,
      estimateCents: estimate?.estimateCents ?? null,
      estimateLowCents: estimate?.lowCents ?? null,
      estimateHighCents: estimate?.highCents ?? null,
      receivedOn: ctx.businessDate,
    },
  });
  await ctx.audit({ action: "web_enquiry.receive", entityType: "Lead", entityId: leadId, siteId: site.id, after: enquiry });
  await ctx.emit({
    type: "WebEnquiryReceived",
    aggregateType: "Lead",
    aggregateId: leadId,
    siteId: site.id,
    payload: { enquiryId: enquiry.id, number, leadId, customerId, vehicleId: enquiry.vehicleId, ownVehicleId, kind: data.kind, newCustomer: !existing },
  });
  const lead = await ctx.tx.lead.findUniqueOrThrow({
    where: { id: leadId },
    select: { id: true, number: true, siteId: true, salesperson: { select: { firstName: true, lastName: true } } },
  });
  return {
    enquiry: { id: enquiry.id, number },
    lead: { id: lead.id, number: lead.number, siteId: lead.siteId, joined: !!open },
    salesperson: lead.salesperson,
    customerId,
    newCustomer: !existing,
    ownVehicleId,
    estimate: estimate && { estimateCents: estimate.estimateCents, lowCents: estimate.lowCents, highCents: estimate.highCents },
  };
}

/** The site's active salespeople with their open leads, and its sales manager, for `routeEnquiry`. */
async function routeTo(ctx: ServiceContext, siteId: string, sellOnly: boolean): Promise<string | null> {
  const holders = await ctx.tx.userRole.findMany({
    where: { siteId, user: { active: true }, role: { key: { in: ["SALESPERSON", "SALES_MANAGER"] } } },
    select: { role: { select: { key: true } }, user: { select: { id: true, email: true } } },
  });
  const salespeople = holders.filter((h) => h.role.key === "SALESPERSON").map((h) => h.user);
  const counts = await ctx.tx.lead.groupBy({
    by: ["salespersonId"],
    where: { siteId, stage: { in: [...OPEN_STAGES] }, salespersonId: { in: salespeople.map((s) => s.id) } },
    _count: { _all: true },
  });
  const open = new Map(counts.map((c) => [c.salespersonId, c._count._all]));
  const manager = holders
    .filter((h) => h.role.key === "SALES_MANAGER")
    .map((h) => h.user)
    .sort((a, b) => a.email.localeCompare(b.email))[0];
  return routeEnquiry({
    sellOnly,
    salespeople: salespeople.map((s) => ({ userId: s.id, email: s.email, openLeads: open.get(s.id) ?? 0 })),
    salesManagerId: manager?.id ?? null,
  });
}
