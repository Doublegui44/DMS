import type { FuelType, Prisma } from "@prisma/client";
import type { ServiceContext } from "@/lib/context";
import { NotFoundError } from "@/lib/errors";
import { getSetting } from "@/modules/core";
import { DEFAULT_FINANCING } from "../domain/financing";
import {
  WEBSITE_PAGE_SIZE,
  WEBSITE_STATUSES,
  advertReference,
  financeExample,
  isNewArrival,
  isOnWebsite,
  marketPosition,
  onSaleSince,
  priceDrop,
  similarCars,
  sortCars,
  type FinanceExample,
  type MarketPosition,
  type PriceDrop,
  type WebsiteFilters,
  type WebsiteSettings,
} from "../domain/website";
import { FUELS } from "../schemas/sales";
import { newPriceBook, valueCar } from "../services/market";
import { websiteSettings } from "../services/website";

/**
 * The group's website (mock, D-096) reads the stock live: a used car on sale or reserved, with a
 * price, is online. Only what an advert shows leaves the DMS: never the cost, stock value or margin.
 * The website is the group's, so it shows every site's cars to anyone who can see used cars.
 */
const ONLINE = { stockType: "VO", status: { in: [...WEBSITE_STATUSES] }, listPriceCents: { gt: 0 } } satisfies Prisma.VehicleWhereInput;

const PUBLIC = {
  id: true,
  vin: true,
  make: true,
  model: true,
  version: true,
  firstRegistration: true,
  mileage: true,
  fuel: true,
  powerHp: true,
  co2: true,
  colour: true,
  vatRegime: true,
  listPriceCents: true,
  status: true,
  stockType: true,
  siteId: true,
  site: { select: { id: true, code: true, name: true, city: true } },
  stockInDate: true,
  statusHistory: { select: { fromStatus: true, toStatus: true, businessDate: true }, orderBy: [{ businessDate: "asc" }, { createdAt: "asc" }] },
  priceChanges: { select: { oldPriceCents: true, newPriceCents: true, businessDate: true }, orderBy: [{ businessDate: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.VehicleSelect;

type Row = Prisma.VehicleGetPayload<{ select: typeof PUBLIC }>;

export interface WebsiteCar {
  id: string;
  reference: string;
  make: string;
  model: string;
  version: string;
  firstRegistration: Date | null;
  mileage: number;
  fuel: FuelType;
  powerHp: number | null;
  co2: number | null;
  colour: string | null;
  /** Standard VAT: a business buyer recovers it (margin-scheme cars show no VAT). */
  vatRecoverable: boolean;
  listPriceCents: number;
  reserved: boolean;
  site: { id: string; code: string; name: string; city: string | null };
  onSaleSince: Date | null;
  newArrival: boolean;
  priceDrop: PriceDrop | null;
  monthlyCents: number;
  market: { position: MarketPosition; diffBp: number; marketCents: number };
}

interface SiteTerms {
  website: WebsiteSettings;
  aprBp: number;
}

async function termsBySite(ctx: ServiceContext, siteIds: string[]): Promise<Map<string, SiteTerms>> {
  const terms = new Map<string, SiteTerms>();
  for (const siteId of new Set(siteIds)) {
    const [website, financing] = await Promise.all([websiteSettings(ctx.tx, siteId), getSetting(ctx.tx, "sales.financing", siteId, DEFAULT_FINANCING)]);
    terms.set(siteId, { website, aprBp: financing.defaultAprBp });
  }
  return terms;
}

function example(price: number, terms: SiteTerms): FinanceExample {
  return financeExample(price, { aprBp: terms.aprBp, months: terms.website.financeMonths, depositBp: terms.website.financeDepositBp });
}

async function toWebsiteCars(ctx: ServiceContext, rows: Row[]): Promise<WebsiteCar[]> {
  if (!rows.length) return [];
  const [book, terms] = await Promise.all([newPriceBook(ctx.tx), termsBySite(ctx, rows.map((r) => r.siteId!))]);
  return rows.map((r) => {
    const t = terms.get(r.siteId!)!;
    const price = r.listPriceCents!;
    const since = onSaleSince(r.statusHistory, r.stockInDate);
    const market = valueCar(book, r, ctx.businessDate).retailCents;
    return {
      id: r.id,
      reference: advertReference(r.site!.code, r.vin),
      make: r.make,
      model: r.model,
      version: r.version,
      firstRegistration: r.firstRegistration,
      mileage: r.mileage,
      fuel: r.fuel,
      powerHp: r.powerHp,
      co2: r.co2,
      colour: r.colour,
      vatRecoverable: r.vatRegime === "STANDARD",
      listPriceCents: price,
      reserved: r.status === "RESERVED",
      site: r.site!,
      onSaleSince: since,
      newArrival: isNewArrival(since, ctx.businessDate, t.website.newArrivalDays),
      priceDrop: priceDrop(r.priceChanges, since, ctx.businessDate, t.website.priceDropDays),
      monthlyCents: example(price, t).monthlyCents,
      market: { ...marketPosition(price, market, t.website), marketCents: market },
    };
  });
}

/** The search page: online cars matching the form, sorted and paged, and the choices of the form. */
export async function getWebsiteListing(ctx: ServiceContext, f: WebsiteFilters) {
  ctx.require("sales.vo_stock", "view");
  const fuel = (FUELS as readonly string[]).includes(f.fuel ?? "") ? (f.fuel as FuelType) : null;
  const [rows, makes, fuels, sites] = await Promise.all([
    ctx.tx.vehicle.findMany({
      where: {
        ...ONLINE,
        ...(f.site ? { siteId: f.site } : {}),
        ...(f.make ? { make: f.make } : {}),
        ...(fuel ? { fuel } : {}),
        ...(f.maxKm ? { mileage: { lte: f.maxKm } } : {}),
        listPriceCents: { gt: 0, ...(f.maxPriceCents ? { lte: f.maxPriceCents } : {}) },
      },
      select: PUBLIC,
    }),
    ctx.tx.vehicle.groupBy({ by: ["make"], where: ONLINE, _count: { _all: true }, orderBy: { make: "asc" } }),
    ctx.tx.vehicle.groupBy({ by: ["fuel"], where: ONLINE, _count: { _all: true }, orderBy: { fuel: "asc" } }),
    ctx.tx.site.findMany({ select: { id: true, name: true, city: true }, orderBy: { name: "asc" } }),
  ]);
  const cars = sortCars(await toWebsiteCars(ctx, rows), f.sort);
  const pages = Math.max(1, Math.ceil(cars.length / WEBSITE_PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page), pages);
  return {
    cars: cars.slice((page - 1) * WEBSITE_PAGE_SIZE, page * WEBSITE_PAGE_SIZE),
    total: cars.length,
    page,
    pages,
    makes: makes.map((m) => ({ value: m.make, count: m._count._all })),
    fuels: fuels.map((x) => ({ value: x.fuel, count: x._count._all })),
    sites,
  };
}

/** An advert: the car, its financing example, up to four similar cars, and whether the user can open it in the DMS. */
export async function getWebsiteCar(ctx: ServiceContext, id: string) {
  ctx.require("sales.vo_stock", "view");
  const row = await ctx.tx.vehicle.findUnique({ where: { id }, select: PUBLIC });
  if (!row?.siteId || !isOnWebsite(row)) throw new NotFoundError("Vehicle", id);
  const others = await ctx.tx.vehicle.findMany({ where: { ...ONLINE, id: { not: id } }, select: { id: true, make: true, listPriceCents: true } });
  const pick = similarCars({ id, make: row.make, listPriceCents: row.listPriceCents! }, others.map((o) => ({ ...o, listPriceCents: o.listPriceCents ?? 0 })));
  const similarRows = await ctx.tx.vehicle.findMany({ where: { id: { in: pick.map((p) => p.id) } }, select: PUBLIC });
  const [car, ...rest] = await toWebsiteCars(ctx, [row, ...pick.map((p) => similarRows.find((r) => r.id === p.id)!)]);
  const terms = (await termsBySite(ctx, [row.siteId])).get(row.siteId)!;
  const site = await ctx.tx.site.findUniqueOrThrow({ where: { id: row.siteId }, select: { id: true, code: true, name: true, address: true, postalCode: true, city: true, phone: true } });
  return { car, finance: example(car.listPriceCents, terms), settings: terms.website, similar: rest, site, canOpenInDms: ctx.can("sales.vo_stock", "view", row.siteId) };
}

/** The frame around every page: the group's name and its dealerships. */
export async function getWebsiteFrame(ctx: ServiceContext) {
  ctx.require("sales.vo_stock", "view");
  const [group, sites] = await Promise.all([
    ctx.tx.group.findFirst({ select: { name: true } }),
    ctx.tx.site.findMany({ select: { id: true, code: true, name: true, address: true, postalCode: true, city: true, phone: true }, orderBy: { name: "asc" } }),
  ]);
  return { groupName: group?.name ?? "", sites };
}

/** "Sell your car": the dealerships, and makes and models to suggest (the catalogue and the cars the group has seen). */
export async function getSellFormData(ctx: ServiceContext) {
  ctx.require("sales.vo_stock", "view");
  const [sites, catalogue, seen] = await Promise.all([
    ctx.tx.site.findMany({ select: { id: true, name: true, city: true }, orderBy: { name: "asc" } }),
    ctx.tx.catalogueModel.findMany({ select: { name: true, brand: { select: { name: true } } } }),
    ctx.tx.vehicle.groupBy({ by: ["make", "model"], orderBy: [{ make: "asc" }, { model: "asc" }] }),
  ]);
  const models = new Map<string, Set<string>>();
  for (const m of [...catalogue.map((c) => ({ make: c.brand.name, model: c.name })), ...seen]) {
    if (!models.has(m.make)) models.set(m.make, new Set());
    models.get(m.make)!.add(m.model);
  }
  return {
    sites,
    makes: [...models.keys()].sort((a, b) => a.localeCompare(b)),
    models: [...models.entries()].flatMap(([make, set]) => [...set].map((model) => ({ make, model }))).sort((a, b) => a.model.localeCompare(b.model)),
  };
}

/** A lead's website enquiries, with the advertised car and the visitor's own car. */
export async function getLeadWebEnquiries(ctx: ServiceContext, leadId: string) {
  const lead = await ctx.tx.lead.findUnique({ where: { id: leadId }, select: { siteId: true } });
  if (!lead) throw new NotFoundError("Lead", leadId);
  ctx.require("sales.lead", "view", lead.siteId);
  const rows = await ctx.tx.webEnquiry.findMany({
    where: { leadId },
    orderBy: { createdAt: "desc" },
    include: {
      vehicle: { select: { id: true, make: true, model: true, version: true, registration: true, stockType: true, status: true, listPriceCents: true, siteId: true } },
      ownVehicle: { select: { id: true, make: true, model: true, version: true, registration: true, stockType: true, status: true, ownerCustomerId: true } },
    },
  });
  return rows.map((e) => ({
    ...e,
    vehicleOnline: !!e.vehicle && isOnWebsite(e.vehicle),
    // The VO purchase form buys the visitor's car while it is still theirs (D-089 prefill).
    canBuyOwnVehicle: !!e.ownVehicle && e.ownVehicle.stockType === "NONE" && e.ownVehicle.ownerCustomerId === e.customerId && ctx.can("sales.vo_stock", "create", lead.siteId),
  }));
}

/** The VO page's "Website" section: is the car online (else why not), its badges, and its enquiries. */
export async function getVehicleOnWebsite(ctx: ServiceContext, vehicleId: string) {
  const row = await ctx.tx.vehicle.findUnique({ where: { id: vehicleId }, select: PUBLIC });
  if (!row) throw new NotFoundError("Vehicle", vehicleId);
  ctx.require("sales.vo_stock", "view", row.siteId);
  const online = !!row.siteId && isOnWebsite(row);
  const [car] = online ? await toWebsiteCars(ctx, [row]) : [null];
  const enquiries = await ctx.tx.webEnquiry.findMany({
    where: { vehicleId },
    orderBy: { createdAt: "desc" },
    select: { id: true, number: true, kind: true, receivedOn: true, firstName: true, lastName: true, lead: { select: { id: true, number: true, stage: true } } },
  });
  const onSale = (WEBSITE_STATUSES as readonly string[]).includes(row.status);
  const reason: "NOT_ON_SALE" | "NO_PRICE" | null = online ? null : onSale ? "NO_PRICE" : "NOT_ON_SALE";
  return { online, car, reason, enquiries };
}
