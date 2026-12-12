/**
 * The group's used-car website (mock, D-096), as pure rules: which cars are online, what each advert
 * shows (new arrival, price drop, financing example, market position) and who gets the enquiry.
 * Nothing is published or synchronised: the website reads the stock as it is.
 */
import { applyRate, type Cents } from "@/lib/money";
import { daysBetween } from "@/lib/dates";
import { monthlyPayment } from "./financing";

/** Used cars on sale, or reserved (shown with a badge), are on the website. */
export const WEBSITE_STATUSES = ["FOR_SALE", "RESERVED"] as const;

export interface WebsiteSettings {
  /** An advert is a new arrival for this many days after the car went on sale. */
  newArrivalDays: number;
  /** A price cut is shown (old price struck through) for this many days. */
  priceDropDays: number;
  /** Representative financing example: duration and deposit. */
  financeMonths: number;
  financeDepositBp: number;
  /** Market position, in bp of the market price: at or below `marketGoodBp` → GOOD, above `marketHighBp` → HIGH. */
  marketGoodBp: number;
  marketHighBp: number;
}

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettings = {
  newArrivalDays: 7,
  priceDropDays: 14,
  financeMonths: 60,
  financeDepositBp: 1000,
  marketGoodBp: -300,
  marketHighBp: 1000,
};

export function isOnWebsite(v: { stockType: string; status: string; listPriceCents: number | null }): boolean {
  return v.stockType === "VO" && (WEBSITE_STATUSES as readonly string[]).includes(v.status) && !!v.listPriceCents && v.listPriceCents > 0;
}

/**
 * When the car went on sale: its first move to FOR_SALE since it last came back to preparation
 * (INTAKE or RECONDITIONING). An expired reservation or a cancelled order does not make it new again.
 * A car created already on sale (no `fromStatus`: stock loaded at the opening) has been on sale
 * since it came into stock. `history` in chronological order.
 */
export function onSaleSince(history: readonly { fromStatus?: string | null; toStatus: string; businessDate: Date }[], stockInDate: Date | null = null): Date | null {
  let since: Date | null = null;
  for (const h of history) {
    if (h.toStatus === "INTAKE" || h.toStatus === "RECONDITIONING") since = null;
    else if (h.toStatus === "FOR_SALE" && !since) since = h.fromStatus === null && stockInDate && stockInDate < h.businessDate ? stockInDate : h.businessDate;
  }
  return since;
}

export function isNewArrival(since: Date | null, today: Date, days: number): boolean {
  return !!since && daysBetween(since, today) < days;
}

export interface PriceDrop {
  /** The price before the cuts, struck through on the advert. */
  oldPriceCents: Cents;
  dropCents: Cents;
  on: Date;
}

/**
 * The price cut an advert shows: the latest price change is a decrease made while the car was on
 * sale, within `days`. Consecutive cuts in that window add up (the old price is the one before the
 * first of them); a rise since then ends the badge. `changes` in chronological order.
 */
export function priceDrop(
  changes: readonly { oldPriceCents: number | null; newPriceCents: number; businessDate: Date }[],
  since: Date | null,
  today: Date,
  days: number,
): PriceDrop | null {
  if (!since || !changes.length) return null;
  const latest = changes[changes.length - 1];
  const counts = (c: (typeof changes)[number]) =>
    c.oldPriceCents !== null && c.newPriceCents < c.oldPriceCents && c.businessDate > since && daysBetween(c.businessDate, today) <= days;
  if (!counts(latest)) return null;
  let first = latest;
  for (let i = changes.length - 2; i >= 0 && counts(changes[i]); i--) first = changes[i];
  return { oldPriceCents: first.oldPriceCents!, dropCents: first.oldPriceCents! - latest.newPriceCents, on: latest.businessDate };
}

export interface FinanceExample {
  depositCents: Cents;
  principalCents: Cents;
  months: number;
  aprBp: number;
  monthlyCents: Cents;
  totalPayableCents: Cents;
  /** Cost of credit: instalments − amount financed. */
  costCents: Cents;
}

/** A representative loan example for an advert: a deposit, the rest over `months` at the lender's rate. */
export function financeExample(priceCents: Cents, a: { aprBp: number; months: number; depositBp: number }): FinanceExample {
  const depositCents = applyRate(priceCents, a.depositBp);
  const principalCents = priceCents - depositCents;
  const monthlyCents = monthlyPayment({ principalCents, aprBp: a.aprBp, months: a.months });
  return {
    depositCents,
    principalCents,
    months: a.months,
    aprBp: a.aprBp,
    monthlyCents,
    totalPayableCents: depositCents + monthlyCents * a.months,
    costCents: monthlyCents * a.months - principalCents,
  };
}

export type MarketPosition = "GOOD" | "FAIR" | "HIGH";

/** Where the asking price sits against the market price of comparable cars (market feed, D-083). */
export function marketPosition(listPriceCents: Cents, marketCents: Cents, bands: Pick<WebsiteSettings, "marketGoodBp" | "marketHighBp">): { position: MarketPosition; diffBp: number } {
  const diffBp = marketCents > 0 ? Math.round(((listPriceCents - marketCents) / marketCents) * 10_000) : 0;
  const position: MarketPosition = diffBp <= bands.marketGoodBp ? "GOOD" : diffBp > bands.marketHighBp ? "HIGH" : "FAIR";
  return { position, diffBp };
}

// ── Enquiries ────────────────────────────────────────────────────────

export const WEB_ENQUIRY_KINDS = ["INFORMATION", "TEST_DRIVE", "CALLBACK", "SELL_MY_CAR"] as const;
export type WebEnquiryKind = (typeof WEB_ENQUIRY_KINDS)[number];
export const WEB_ENQUIRY_PLANS = ["SELL_ONLY", "REPLACE_USED", "REPLACE_NEW"] as const;
export type WebEnquiryPlan = (typeof WEB_ENQUIRY_PLANS)[number];

/** What the lead is about: a new car when the visitor sells to buy new, else a used one. */
export function enquiryInterest(plan: WebEnquiryPlan | null | undefined): "VN" | "VO" {
  return plan === "REPLACE_NEW" ? "VN" : "VO";
}

/**
 * Who gets the lead. A car to buy from a visitor who only sells goes to the sales manager (who buys
 * used cars); anything else to the site's salesperson with the fewest open leads (ties by email),
 * then the sales manager, then nobody.
 */
export function routeEnquiry(a: {
  sellOnly: boolean;
  salespeople: readonly { userId: string; email: string; openLeads: number }[];
  salesManagerId: string | null;
}): string | null {
  if (a.sellOnly && a.salesManagerId) return a.salesManagerId;
  const best = [...a.salespeople].sort((x, y) => x.openLeads - y.openLeads || x.email.localeCompare(y.email))[0];
  return best?.userId ?? a.salesManagerId;
}

const KIND_LABEL: Record<WebEnquiryKind, string> = {
  INFORMATION: "enquiry",
  TEST_DRIVE: "test drive request",
  CALLBACK: "call-back request",
  SELL_MY_CAR: "sell my car",
};
const PLAN_LABEL: Record<WebEnquiryPlan, string> = { SELL_ONLY: "sell only", REPLACE_USED: "wants a used car", REPLACE_NEW: "wants a new car" };

/** One line for the lead (stored, so in English like every record, D-082). */
export function enquirySummary(e: {
  kind: WebEnquiryKind;
  vehicle?: { make: string; model: string; version: string; registration: string | null } | null;
  car?: { make: string; model: string; year: number | null; mileage: number } | null;
  plan?: WebEnquiryPlan | null;
}): string {
  const head = `Website ${KIND_LABEL[e.kind]}`;
  if (e.kind === "SELL_MY_CAR" && e.car) {
    const car = [`${e.car.make} ${e.car.model}`, e.car.year ? String(e.car.year) : null, `${e.car.mileage.toLocaleString("en-GB")} km`].filter(Boolean).join(", ");
    return `${head}: ${car}${e.plan ? ` (${PLAN_LABEL[e.plan]})` : ""}`;
  }
  if (!e.vehicle) return head;
  const name = `${e.vehicle.make} ${e.vehicle.model} ${e.vehicle.version}`.trim();
  return `${head}: ${name}${e.vehicle.registration ? ` (${e.vehicle.registration})` : ""}`;
}

// ── Listing ──────────────────────────────────────────────────────────

export const WEBSITE_SORTS = ["newest", "price-asc", "price-desc", "mileage"] as const;
export type WebsiteSort = (typeof WEBSITE_SORTS)[number];
export const WEBSITE_PAGE_SIZE = 12;

export interface WebsiteFilters {
  site: string | null;
  make: string | null;
  fuel: string | null;
  maxPriceCents: number | null;
  maxKm: number | null;
  sort: WebsiteSort;
  page: number;
}

/** Search form values from the URL; anything unreadable is ignored rather than refused. */
export function parseWebsiteFilters(sp: Record<string, string | string[] | undefined>): WebsiteFilters {
  const one = (k: string) => {
    const v = sp[k];
    const s = (Array.isArray(v) ? v[0] : v)?.trim();
    return s ? s : null;
  };
  const whole = (k: string) => {
    const s = one(k)?.replace(/[\s.]/g, "");
    const n = s && /^\d+$/.test(s) ? Number(s) : null;
    return n !== null && Number.isSafeInteger(n) && n > 0 ? n : null;
  };
  const euros = whole("maxPrice");
  const sort = one("sort");
  const page = whole("page");
  return {
    site: one("site"),
    make: one("make"),
    fuel: one("fuel"),
    maxPriceCents: euros !== null ? euros * 100 : null,
    maxKm: whole("maxKm"),
    sort: (WEBSITE_SORTS as readonly string[]).includes(sort ?? "") ? (sort as WebsiteSort) : "newest",
    page: page ?? 1,
  };
}

export interface SortableCar {
  id: string;
  listPriceCents: number;
  mileage: number;
  onSaleSince: Date | null;
}

/** Newest first (then cheapest), cheapest or dearest first, or lowest mileage; ties by id so pages never shuffle. */
export function sortCars<T extends SortableCar>(cars: readonly T[], sort: WebsiteSort): T[] {
  const time = (c: T) => c.onSaleSince?.getTime() ?? 0;
  const by: Record<WebsiteSort, (a: T, b: T) => number> = {
    newest: (a, b) => time(b) - time(a) || a.listPriceCents - b.listPriceCents,
    "price-asc": (a, b) => a.listPriceCents - b.listPriceCents,
    "price-desc": (a, b) => b.listPriceCents - a.listPriceCents,
    mileage: (a, b) => a.mileage - b.mileage,
  };
  return [...cars].sort((a, b) => by[sort](a, b) || a.id.localeCompare(b.id));
}

/** Up to `n` other cars to suggest: same make first, then the nearest price. */
export function similarCars<T extends { id: string; make: string; listPriceCents: number }>(car: T, others: readonly T[], n = 4): T[] {
  return others
    .filter((o) => o.id !== car.id)
    .map((o) => ({ o, make: o.make === car.make ? 0 : 1, gap: Math.abs(o.listPriceCents - car.listPriceCents) }))
    .sort((a, b) => a.make - b.make || a.gap - b.gap || a.o.id.localeCompare(b.o.id))
    .slice(0, n)
    .map((x) => x.o);
}

/** The advert's reference: the site code and the end of the VIN (the plate stays off the website). */
export function advertReference(siteCode: string, vin: string): string {
  return `${siteCode}-${vin.slice(-6)}`;
}

/** The website's (fictional) address, from the group's name: "Groupe Atlantique Automobiles" → atlantique-automobiles.example. */
export function websiteDomain(groupName: string): string {
  const words = groupName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const name = (words[0] === "groupe" || words[0] === "group") && words.length > 1 ? words.slice(1) : words;
  return `${name.join("-") || "dealer"}.example`;
}
