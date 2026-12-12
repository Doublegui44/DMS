import { describe, expect, it } from "vitest";
import {
  DEFAULT_WEBSITE_SETTINGS,
  advertReference,
  enquiryInterest,
  enquirySummary,
  financeExample,
  isNewArrival,
  isOnWebsite,
  marketPosition,
  onSaleSince,
  parseWebsiteFilters,
  priceDrop,
  routeEnquiry,
  similarCars,
  sortCars,
  websiteDomain,
} from "@/modules/sales/domain/website";
import { monthlyPayment } from "@/modules/sales/domain/financing";
import { webEnquiryInputSchema } from "@/modules/sales/schemas/sales";
import { bodyStyle, carArt } from "@/components/website/car-art";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("what is on the website (D-096)", () => {
  it("lists used cars on sale or reserved, with a price", () => {
    expect(isOnWebsite({ stockType: "VO", status: "FOR_SALE", listPriceCents: 1_500_000 })).toBe(true);
    expect(isOnWebsite({ stockType: "VO", status: "RESERVED", listPriceCents: 1_500_000 })).toBe(true);
    expect(isOnWebsite({ stockType: "VO", status: "RECONDITIONING", listPriceCents: 1_500_000 })).toBe(false);
    expect(isOnWebsite({ stockType: "VO", status: "SOLD", listPriceCents: 1_500_000 })).toBe(false);
    expect(isOnWebsite({ stockType: "VO", status: "FOR_SALE", listPriceCents: null })).toBe(false);
    expect(isOnWebsite({ stockType: "VN", status: "IN_STOCK", listPriceCents: 3_000_000 })).toBe(false);
  });

  it("dates the advert from the first move on sale since the car was last prepared", () => {
    const h = (to: string, iso: string) => ({ toStatus: to, businessDate: d(iso) });
    expect(onSaleSince([h("INTAKE", "2026-10-01"), h("RECONDITIONING", "2026-10-04")])).toBeNull();
    // A reservation that expires does not make the car new again.
    expect(onSaleSince([h("INTAKE", "2026-10-01"), h("FOR_SALE", "2026-10-12"), h("RESERVED", "2026-10-20"), h("FOR_SALE", "2026-10-27")])).toEqual(d("2026-10-12"));
    // Back to reconditioning, then on sale again: a new advert.
    expect(onSaleSince([h("FOR_SALE", "2026-10-12"), h("RECONDITIONING", "2026-11-02"), h("FOR_SALE", "2026-11-09")])).toEqual(d("2026-11-09"));
    // Created on sale (opening stock, recorded the day it was loaded): on sale since it came into stock.
    const created = { fromStatus: null, toStatus: "FOR_SALE", businessDate: d("2026-12-12") };
    expect(onSaleSince([created], d("2026-08-08"))).toEqual(d("2026-08-08"));
    expect(onSaleSince([created], null)).toEqual(d("2026-12-12"));
    expect(onSaleSince([{ ...h("FOR_SALE", "2026-10-12"), fromStatus: "RECONDITIONING" }], d("2026-08-08"))).toEqual(d("2026-10-12"));
    expect(isNewArrival(d("2026-11-09"), d("2026-11-15"), 7)).toBe(true);
    expect(isNewArrival(d("2026-11-09"), d("2026-11-16"), 7)).toBe(false);
    expect(isNewArrival(null, d("2026-11-16"), 7)).toBe(false);
  });
});

describe("price drop badge", () => {
  const since = d("2026-10-10");
  const c = (iso: string, oldPriceCents: number | null, newPriceCents: number) => ({ businessDate: d(iso), oldPriceCents, newPriceCents });

  it("shows a recent cut made while the car was on sale", () => {
    expect(priceDrop([c("2026-11-20", 1_599_000, 1_549_000)], since, d("2026-12-01"), 30)).toEqual({ oldPriceCents: 1_599_000, dropCents: 50_000, on: d("2026-11-20") });
  });

  it("adds up consecutive cuts in the window, and forgets cuts that are too old", () => {
    const cuts = [c("2026-11-05", 1_699_000, 1_649_000), c("2026-11-25", 1_649_000, 1_599_000)];
    expect(priceDrop(cuts, since, d("2026-12-01"), 30)).toEqual({ oldPriceCents: 1_699_000, dropCents: 100_000, on: d("2026-11-25") });
    expect(priceDrop(cuts, since, d("2026-12-20"), 30)).toEqual({ oldPriceCents: 1_649_000, dropCents: 50_000, on: d("2026-11-25") });
    expect(priceDrop(cuts, since, d("2027-01-10"), 30)).toBeNull();
  });

  it("ignores rises, the price set when listing, and cuts before the car went on sale", () => {
    expect(priceDrop([c("2026-11-05", 1_599_000, 1_549_000), c("2026-11-20", 1_549_000, 1_579_000)], since, d("2026-12-01"), 30)).toBeNull();
    expect(priceDrop([c("2026-10-10", 1_699_000, 1_599_000)], since, d("2026-10-20"), 30)).toBeNull();
    expect(priceDrop([c("2026-10-20", null, 1_599_000)], since, d("2026-10-25"), 30)).toBeNull();
    expect(priceDrop([c("2026-10-20", 1_699_000, 1_599_000)], null, d("2026-10-25"), 30)).toBeNull();
    expect(priceDrop([], since, d("2026-10-25"), 30)).toBeNull();
  });
});

describe("financing example and market position", () => {
  it("takes the deposit off and spreads the rest at the lender's rate", () => {
    const f = financeExample(1_890_000, { aprBp: 590, months: 60, depositBp: 1000 });
    expect(f.depositCents).toBe(189_000);
    expect(f.principalCents).toBe(1_701_000);
    expect(f.monthlyCents).toBe(monthlyPayment({ principalCents: 1_701_000, aprBp: 590, months: 60 }));
    expect(f.totalPayableCents).toBe(189_000 + f.monthlyCents * 60);
    expect(f.costCents).toBe(f.monthlyCents * 60 - 1_701_000);
    expect(f.costCents).toBeGreaterThan(0);
  });

  it("places the price against the market in three bands", () => {
    const bands = { marketGoodBp: -300, marketHighBp: 1000 };
    expect(marketPosition(970_000, 1_000_000, bands)).toEqual({ position: "GOOD", diffBp: -300 });
    expect(marketPosition(980_000, 1_000_000, bands).position).toBe("FAIR");
    expect(marketPosition(1_100_000, 1_000_000, bands).position).toBe("FAIR");
    expect(marketPosition(1_110_000, 1_000_000, bands)).toEqual({ position: "HIGH", diffBp: 1100 });
    expect(DEFAULT_WEBSITE_SETTINGS.marketGoodBp).toBeLessThan(DEFAULT_WEBSITE_SETTINGS.marketHighBp);
  });
});

describe("enquiries into the CRM", () => {
  const people = [
    { userId: "b", email: "salesperson2@dms.test", openLeads: 4 },
    { userId: "a", email: "salesperson1@dms.test", openLeads: 4 },
    { userId: "c", email: "salesperson3@dms.test", openLeads: 6 },
  ];

  it("gives the lead to the salesperson with the fewest open leads, ties by email", () => {
    expect(routeEnquiry({ sellOnly: false, salespeople: people, salesManagerId: "m" })).toBe("a");
    expect(routeEnquiry({ sellOnly: false, salespeople: [{ ...people[2], openLeads: 1 }, people[0]], salesManagerId: "m" })).toBe("c");
  });

  it("sends a car to buy to the sales manager, and falls back to them when nobody sells", () => {
    expect(routeEnquiry({ sellOnly: true, salespeople: people, salesManagerId: "m" })).toBe("m");
    expect(routeEnquiry({ sellOnly: true, salespeople: people, salesManagerId: null })).toBe("a");
    expect(routeEnquiry({ sellOnly: false, salespeople: [], salesManagerId: "m" })).toBe("m");
    expect(routeEnquiry({ sellOnly: false, salespeople: [], salesManagerId: null })).toBeNull();
  });

  it("opens a new-car lead only for a visitor who sells to buy new", () => {
    expect(enquiryInterest("REPLACE_NEW")).toBe("VN");
    expect(enquiryInterest("REPLACE_USED")).toBe("VO");
    expect(enquiryInterest("SELL_ONLY")).toBe("VO");
    expect(enquiryInterest(null)).toBe("VO");
  });

  it("sums the enquiry up in one English line", () => {
    const vehicle = { make: "Peugeot", model: "308", version: "Allure BlueHDi 130", registration: "GA-123-BC" };
    expect(enquirySummary({ kind: "TEST_DRIVE", vehicle })).toBe("Website test drive request: Peugeot 308 Allure BlueHDi 130 (GA-123-BC)");
    expect(enquirySummary({ kind: "INFORMATION", vehicle: { ...vehicle, registration: null } })).toBe("Website enquiry: Peugeot 308 Allure BlueHDi 130");
    expect(enquirySummary({ kind: "SELL_MY_CAR", car: { make: "Renault", model: "Clio", year: 2019, mileage: 64_000 }, plan: "REPLACE_USED" })).toBe(
      "Website sell my car: Renault Clio, 2019, 64,000 km (wants a used car)",
    );
  });

  it("validates the forms: a car or a dealership, a phone to call back", () => {
    const base = { firstName: "Léa", lastName: "Martin", email: " Lea.Martin@Example.fr " };
    const ok = webEnquiryInputSchema.safeParse({ ...base, kind: "INFORMATION", vehicleId: "v1", consentEmail: "on" });
    expect(ok.success && ok.data.email).toBe("lea.martin@example.fr");
    expect(ok.success && ok.data.consentEmail).toBe(true);
    expect(ok.success && ok.data.consentSms).toBe(false);
    const paths = (input: object) => {
      const r = webEnquiryInputSchema.safeParse(input);
      return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
    };
    expect(paths({ ...base, kind: "INFORMATION" })).toEqual(["vehicleId"]);
    expect(paths({ ...base, kind: "CALLBACK", vehicleId: "v1" })).toEqual(["phone"]);
    expect(paths({ ...base, kind: "TEST_DRIVE", vehicleId: "v1", phone: "06 12 34 56 78" })).toEqual([]);
    expect(paths({ ...base, kind: "SELL_MY_CAR" })).toEqual(["siteId", "plan", "car"]);
    expect(paths({ ...base, email: "nope", kind: "INFORMATION", vehicleId: "v1" })).toEqual(["email"]);
    const car = { make: "Renault", model: "Clio", firstRegistration: "2019-05-01", mileage: "64000", fuel: "PETROL", vin: "vf1abc123" };
    expect(paths({ ...base, kind: "SELL_MY_CAR", siteId: "s", plan: "SELL_ONLY", car })).toEqual(["car.vin"]);
    expect(paths({ ...base, kind: "SELL_MY_CAR", siteId: "s", plan: "SELL_ONLY", car: { ...car, vin: "" } })).toEqual([]);
  });
});

describe("listing", () => {
  it("reads the search form from the URL and ignores what it cannot read", () => {
    expect(parseWebsiteFilters({ site: "s1", make: "Peugeot", maxPrice: "15 000", maxKm: "80000", sort: "price-asc", page: "2" })).toEqual({
      site: "s1",
      make: "Peugeot",
      fuel: null,
      maxPriceCents: 1_500_000,
      maxKm: 80_000,
      sort: "price-asc",
      page: 2,
    });
    expect(parseWebsiteFilters({ maxPrice: "cheap", sort: "random", page: "-1", make: "" })).toMatchObject({ make: null, maxPriceCents: null, sort: "newest", page: 1 });
  });

  const cars = [
    { id: "a", make: "Peugeot", listPriceCents: 1_500_000, mileage: 60_000, onSaleSince: d("2026-11-01") },
    { id: "b", make: "Renault", listPriceCents: 1_200_000, mileage: 20_000, onSaleSince: d("2026-11-20") },
    { id: "c", make: "Peugeot", listPriceCents: 1_900_000, mileage: 40_000, onSaleSince: d("2026-11-20") },
    { id: "d", make: "Dacia", listPriceCents: 1_450_000, mileage: 90_000, onSaleSince: null },
  ];

  it("sorts newest first, by price or by mileage, ties stable", () => {
    expect(sortCars(cars, "newest").map((c) => c.id)).toEqual(["b", "c", "a", "d"]);
    expect(sortCars(cars, "price-asc").map((c) => c.id)).toEqual(["b", "d", "a", "c"]);
    expect(sortCars(cars, "price-desc").map((c) => c.id)).toEqual(["c", "a", "d", "b"]);
    expect(sortCars(cars, "mileage").map((c) => c.id)).toEqual(["b", "c", "a", "d"]);
  });

  it("suggests the same make first, then the nearest price", () => {
    expect(similarCars(cars[0], cars, 3).map((c) => c.id)).toEqual(["c", "d", "b"]);
    expect(advertReference("NTE", "VF3ABCDEFGH123456")).toBe("NTE-123456");
  });

  it("names the website after the group, on a domain that cannot exist", () => {
    expect(websiteDomain("Groupe Atlantique Automobiles")).toBe("atlantique-automobiles.example");
    expect(websiteDomain("Test group")).toBe("test-group.example");
    expect(websiteDomain("Garage Éric & Fils")).toBe("garage-eric-fils.example");
    expect(websiteDomain("")).toBe("dealer.example");
  });
});

describe("car pictures", () => {
  it("draws SUVs, city cars and compacts from the model name", () => {
    expect(bodyStyle("3008")).toBe("SUV");
    expect(bodyStyle("C5 Aircross")).toBe("SUV");
    expect(bodyStyle("Captur")).toBe("SUV");
    expect(bodyStyle("Clio")).toBe("CITY");
    expect(bodyStyle("208")).toBe("CITY");
    expect(bodyStyle("Mégane")).toBe("COMPACT");
    expect(bodyStyle("Unknown model")).toBe("COMPACT");
  });

  it("paints the car from its colour name, the same way every time", () => {
    expect(carArt({ model: "308", colour: "Rouge Elixir", seed: "v1" }).paint).toBe("#c62f2f");
    expect(carArt({ model: "308", colour: null, seed: "v1" })).toEqual(carArt({ model: "308", colour: null, seed: "v1" }));
    expect(carArt({ model: "3008", colour: "Blanc Nacré", seed: "v2" }).body).toMatch(/^M/);
  });
});
