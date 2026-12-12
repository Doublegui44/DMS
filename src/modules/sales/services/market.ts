import type { ServiceContext } from "@/lib/context";
import type { Tx } from "@/lib/db";
import { parseInput } from "@/lib/validation";
import { ageInYears, valueOnMarket, type MarketFuel, type MarketValuation } from "../domain/market";
import { marketQueryInputSchema, type MarketQueryInput } from "../schemas/sales";

/** Price of a car new, incl. VAT, when the make and model are not in the catalogue (fictional). */
export const FALLBACK_NEW_PRICE_CENTS = 2_800_000;

export type CarValuation = MarketValuation & { newPriceCents: number; fromCatalogue: boolean; ageYears: number };

/** New prices incl. VAT by make and model, for valuing many cars with one read of the catalogue. */
export type NewPriceBook = (make: string, model: string) => { newPriceCents: number; fromCatalogue: boolean };

const priceKey = (make: string, model: string) => `${make.trim().toLowerCase()}|${model.trim().toLowerCase()}`;

/** The cheapest catalogue version of each model the group sells, incl. standard VAT; others get the fallback. */
export async function newPriceBook(tx: Tx): Promise<NewPriceBook> {
  const versions = await tx.catalogueVersion.findMany({
    select: { listPriceExclVatCents: true, model: { select: { name: true, brand: { select: { name: true } } } } },
  });
  const book = new Map<string, number>();
  for (const v of versions) {
    const key = priceKey(v.model.brand.name, v.model.name);
    const price = Math.round(v.listPriceExclVatCents * 1.2);
    if (!book.has(key) || price < book.get(key)!) book.set(key, price);
  }
  return (make, model) => {
    const price = book.get(priceKey(make, model));
    return { newPriceCents: price ?? FALLBACK_NEW_PRICE_CENTS, fromCatalogue: price !== undefined };
  };
}

/** What the market price feed says of one car on `today`: the same answer for the trade-in form and the website. */
export function valueCar(
  book: NewPriceBook,
  car: { make: string; model: string; firstRegistration: Date | null; mileage: number; fuel: MarketFuel },
  today: Date,
): CarValuation {
  const { newPriceCents, fromCatalogue } = book(car.make, car.model);
  const ageYears = car.firstRegistration ? ageInYears(car.firstRegistration, today) : 0;
  const valuation = valueOnMarket({ make: car.make, model: car.model, newPriceCents, ageYears, mileage: car.mileage, fuel: car.fuel }, today.getUTCFullYear());
  return { ...valuation, newPriceCents, fromCatalogue, ageYears };
}

/**
 * Asks the market price feed (mock, D-083) for a used car's trade value. The new price comes from
 * the catalogue when the group sells that model (cheapest version, incl. standard VAT), else a
 * flat fallback. Reads only: nothing is saved, the salesperson copies the estimate if it suits.
 */
export async function getMarketValuation(ctx: ServiceContext, input: MarketQueryInput): Promise<CarValuation> {
  ctx.require("sales.trade_in", "view");
  const q = parseInput(marketQueryInputSchema, input);
  return valueCar(await newPriceBook(ctx.tx), q, ctx.businessDate);
}
