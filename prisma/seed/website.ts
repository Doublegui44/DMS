/**
 * Seed — the group's website (Phase 15, D-096), after the history. Each site's sales manager has
 * been running the Monday ageing review: an aged used car gets its latest cut on the Monday its
 * four-weekly cadence last came round (the simulator's rule), so price drops spread over the last
 * four Mondays. Then visitors send two or three advert enquiries and one "sell your car" per site
 * over the last three open days, so web leads wait in the pipeline.
 *
 * Its own Faker instance (seed 4545) keeps the earlier seed data identical.
 */
import { Faker, base, en, fr } from "@faker-js/faker";
import { loadActor } from "@/lib/actor";
import { runCommand, type Actor, type ServiceContext } from "@/lib/context";
import { addDays, isoDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { generateFrenchPlate, generateVin } from "@/modules/core";
import { receiveWebEnquiry, repriceVo, salesSettings, WEBSITE_ACTOR, type WebEnquiryInput } from "@/modules/sales";
import { agedReprice, mobileNumber, VISITOR_MESSAGES, visitorEmail } from "@/modules/simulation";
import { isWorkshopOpen } from "@/modules/workshop";

/** The Monday cut on aged used cars, in % (the simulator's default rate). */
const AGED_REPRICE_PCT = 3;
const ADVERT_KINDS = ["INFORMATION", "INFORMATION", "TEST_DRIVE", "TEST_DRIVE", "CALLBACK"] as const;
const PLANS = ["SELL_ONLY", "REPLACE_USED", "REPLACE_NEW"] as const;

export async function seedWebsite(today: Date) {
  const f = new Faker({ locale: [fr, en, base] });
  f.seed(4545);
  const rnd = () => f.number.float({ min: 0, max: 1, fractionDigits: 6 }) % 1;
  const stats = { repriced: 0, enquiries: 0, sellMyCar: 0, skipped: 0 };

  async function step<T>(name: string, actor: Actor, siteId: string, day: Date, fn: (ctx: ServiceContext) => Promise<T>) {
    try {
      return await runCommand({ actor, siteId, businessDate: day }, fn);
    } catch (e) {
      if (!(e instanceof DomainError)) throw e;
      stats.skipped++;
      if (process.env.SEED_PROFILE) console.warn(`[seed:website] ${isoDate(day)} ${name} skipped: ${e.message}`);
      return undefined;
    }
  }

  async function unique<T extends "vin" | "registration">(field: T, make: () => string) {
    for (;;) {
      const value = make();
      if (!(await db.vehicle.findFirst({ where: { [field]: value }, select: { id: true } }))) return value;
    }
  }

  const monday = addDays(today, -((today.getUTCDay() + 6) % 7));
  const openDays: Date[] = [];
  for (let d = today; openDays.length < 3; d = addDays(d, -1)) if (isWorkshopOpen(d)) openDays.unshift(d);
  const notTraining = { voPurchases: { none: { customer: { isTraining: true } } } };

  for (const site of await db.site.findMany({ orderBy: { code: "asc" } })) {
    // 1. The ageing review: past the first alert and no price change for four weeks.
    const grant = await db.userRole.findFirst({ where: { siteId: site.id, role: { key: "SALES_MANAGER" }, user: { active: true } }, orderBy: { user: { email: "asc" } } });
    const manager = grant ? await loadActor(grant.userId) : null;
    if (manager) {
      const firstAlert = (await salesSettings(db, site.id)).ageingThresholdsDays[0] ?? 60;
      const cars = await db.vehicle.findMany({
        where: { siteId: site.id, stockType: "VO", status: "FOR_SALE", listPriceCents: { not: null }, stockInDate: { lte: addDays(monday, -firstAlert) }, ...notTraining },
        include: { priceChanges: { orderBy: { businessDate: "desc" }, take: 1, select: { businessDate: true } } },
        orderBy: { vin: "asc" },
      });
      for (const car of cars) {
        // The first Monday past the alert, then every four weeks: the last of those up to this Monday.
        const aged = addDays(car.stockInDate!, firstAlert);
        const first = addDays(aged, (8 - aged.getUTCDay()) % 7);
        const cut = addDays(monday, -(Math.round((monday.getTime() - first.getTime()) / 86_400_000) % 28));
        const last = car.priceChanges[0]?.businessDate;
        if (cut < first || (last && last > addDays(cut, -28))) continue;
        const next = agedReprice({ listPriceCents: car.listPriceCents!, stockValueCents: car.stockValueCents, standardVat: car.vatRegime === "STANDARD", pct: AGED_REPRICE_PCT });
        if (next && (await step("reprice aged car", manager, site.id, cut, (ctx) => repriceVo(ctx, car.id, { listPriceCents: next, reason: "Ageing stock review" })))) stats.repriced++;
      }
    }

    // 2. Visitors: advert enquiries and one "sell your car", in date order.
    const online = await db.vehicle.findMany({
      where: { siteId: site.id, stockType: "VO", status: { in: ["FOR_SALE", "RESERVED"] }, listPriceCents: { not: null }, ...notTraining },
      select: { id: true },
      orderBy: { vin: "asc" },
    });
    const tasks = Array.from({ length: online.length ? 2 + (rnd() < 0.5 ? 1 : 0) : 0 }, () => ({ day: openDays[Math.floor(rnd() * 3)], sell: false }));
    tasks.push({ day: openDays[Math.floor(rnd() * 3)], sell: true });
    tasks.sort((a, b) => a.day.getTime() - b.day.getTime());
    for (const task of tasks) {
      const firstName = f.person.firstName();
      const lastName = f.person.lastName();
      const visitor = {
        firstName,
        lastName,
        email: visitorEmail(firstName, lastName, f.number.int({ min: 1, max: 999 })),
        phone: mobileNumber(f.number.int({ min: 0, max: 99_999_999 })),
        consentEmail: rnd() < 0.45,
        consentSms: rnd() < 0.2,
        consentPhone: rnd() < 0.1,
      };
      let input: WebEnquiryInput;
      if (task.sell) {
        const total = await db.vehicle.count({ where: { stockType: "VO" } });
        const model = await db.vehicle.findFirstOrThrow({ where: { stockType: "VO" }, orderBy: { vin: "asc" }, skip: Math.floor(rnd() * total) });
        const age = 2 + Math.floor(rnd() * 8);
        input = {
          kind: "SELL_MY_CAR",
          siteId: site.id,
          plan: PLANS[Math.floor(rnd() * PLANS.length)],
          ...visitor,
          car: {
            make: model.make,
            model: model.model,
            version: model.version,
            firstRegistration: isoDate(addDays(task.day, -Math.round(age * 365 + rnd() * 300))),
            mileage: Math.round((age * (8_000 + rnd() * 9_000)) / 100) * 100,
            fuel: model.fuel,
            registration: await unique("registration", () => generateFrenchPlate(rnd)),
            vin: await unique("vin", () => generateVin(model.vin.slice(0, 3), rnd, "K")),
          },
        };
      } else {
        input = {
          kind: ADVERT_KINDS[Math.floor(rnd() * ADVERT_KINDS.length)],
          vehicleId: online[Math.floor(rnd() * online.length)].id,
          ...visitor,
          message: rnd() < 0.5 ? VISITOR_MESSAGES[Math.floor(rnd() * VISITOR_MESSAGES.length)] : null,
        };
      }
      if (await step(task.sell ? "sell my car" : "web enquiry", WEBSITE_ACTOR, site.id, task.day, (ctx) => receiveWebEnquiry(ctx, input))) {
        if (task.sell) stats.sellMyCar++;
        else stats.enquiries++;
      }
    }
  }
  return { stats };
}
