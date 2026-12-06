import { beforeEach, describe, expect, it } from "vitest";
import { createCustomer } from "@/modules/core";
import {
  createAndIssueInvoice,
  ensurePeriods,
  getFecExport,
  getPeriodChecklist,
  getProfitAndLoss,
  getTrialBalance,
  lockPeriod,
  postManualEntry,
  reopenPeriod,
  YEAR_END_SOURCE,
} from "@/modules/accounting";
import { balanceOf, db, resetHandlers, resetWithAccounting, sys } from "./helpers";

/** D-095: locking December closes the fiscal year; reopening it reverses the close. */

let org: Awaited<ReturnType<typeof resetWithAccounting>>;
let customerId: string;
const JAN_4 = new Date("2027-01-04");
const year2026 = { from: new Date("2026-01-01"), to: new Date("2026-12-31") };

beforeEach(async () => {
  resetHandlers();
  org = await resetWithAccounting();
  customerId = (await sys((ctx) => createCustomer(ctx, { kind: "INDIVIDUAL", firstName: "Jeanne", lastName: "Martin", homeSiteId: org.siteA.id }))).id;
  await sys((ctx) => ensurePeriods(ctx.tx, new Date("2026-11-01"), new Date("2027-01-31")));
  // Site A earns €155 on a workshop invoice in November; site B pays €100 rent in December.
  await sys(
    (ctx) =>
      createAndIssueInvoice(ctx, {
        siteId: org.siteA.id,
        customerId,
        lines: [
          { label: "Service labour", quantity: 1.5, unitPriceExclVatCents: 9_500, departmentCode: "WORKSHOP", revenueKey: "REVENUE_LABOUR" },
          { label: "Oil filter", quantity: 1, unitPriceExclVatCents: 1_250, departmentCode: "PARTS", revenueKey: "REVENUE_PARTS" },
        ],
      }),
    new Date("2026-11-10"),
  );
  await sys(
    (ctx) =>
      postManualEntry(ctx, {
        journalCode: "OD",
        siteId: org.siteB.id,
        entryDate: "2026-12-05",
        label: "Rent December",
        lines: [
          { accountCode: "613200", debitCents: 10_000, departmentCode: "OVERHEAD" },
          { accountCode: "512100", creditCents: 10_000 },
        ],
      }),
    new Date("2026-12-05"),
  );
});

const period = (year: number, month: number) => db.fiscalPeriod.findFirstOrThrow({ where: { year, month } });
const closings = () => db.journalEntry.findMany({ where: { sourceType: YEAR_END_SOURCE }, include: { lines: true }, orderBy: { number: "asc" } });

async function lockYear() {
  await sys(async (ctx) => lockPeriod(ctx, (await period(2026, 11)).id), JAN_4);
  await sys(async (ctx) => lockPeriod(ctx, (await period(2026, 12)).id), JAN_4);
}

/** Net balance of every income and expense account, all dates. */
async function resultClassBalances() {
  const rows = await db.journalLine.groupBy({
    by: ["accountCode"],
    where: { OR: [{ accountCode: { startsWith: "6" } }, { accountCode: { startsWith: "7" } }] },
    _sum: { debitCents: true, creditCents: true },
  });
  return Object.fromEntries(rows.map((r) => [r.accountCode, (r._sum.debitCents ?? 0) - (r._sum.creditCents ?? 0)]));
}

function fecRows(content: string) {
  return content
    .trim()
    .split("\r\n")
    .slice(1)
    .map((r) => r.split("|"))
    .map((c) => ({ journal: c[0], number: c[2], date: c[3], account: c[4], aux: c[6], debit: c[11], credit: c[12] }));
}

describe("fiscal year end (D-095)", () => {
  it("announces the result on December's checklist", async () => {
    await sys(async (ctx) => lockPeriod(ctx, (await period(2026, 11)).id), JAN_4);
    const { checks, canLock } = await sys(async (ctx) => getPeriodChecklist(ctx, (await period(2026, 12)).id), JAN_4);
    expect(checks.find((c) => c.key === "year_end")).toMatchObject({ ok: true, blocking: false, resultCents: 5_500 });
    expect(canLock).toBe(true);
    const nov = await sys(async (ctx) => getPeriodChecklist(ctx, (await period(2026, 11)).id), JAN_4);
    expect(nov.checks.some((c) => c.key === "year_end")).toBe(false);
  });

  it("locking December closes each site's year into the result accounts; the reports still show the year", async () => {
    const pnlBefore = await sys((ctx) => getProfitAndLoss(ctx, year2026), JAN_4);
    const tbBefore = await sys((ctx) => getTrialBalance(ctx, year2026), JAN_4);
    expect(pnlBefore.total.resultCents).toBe(5_500);
    await lockYear();

    const entries = await closings();
    expect(entries).toHaveLength(2);
    for (const e of entries) {
      expect(e).toMatchObject({ journalCode: "OD", sourceId: "2026", entryDate: new Date("2026-12-31") });
      expect(e.lines.reduce((s, l) => s + l.debitCents - l.creditCents, 0)).toBe(0);
    }
    // Every income and expense account is back to zero; the results sit in 120000 / 129000.
    expect(Object.values(await resultClassBalances()).every((b) => b === 0)).toBe(true);
    expect(await balanceOf("120000", { siteId: org.siteA.id })).toBe(-15_500);
    expect(await balanceOf("129000", { siteId: org.siteB.id })).toBe(10_000);

    // P&L and trial balance of 2026 read the year before its close.
    const pnlAfter = await sys((ctx) => getProfitAndLoss(ctx, year2026), JAN_4);
    expect(pnlAfter.total).toEqual(pnlBefore.total);
    const tbAfter = await sys((ctx) => getTrialBalance(ctx, year2026), JAN_4);
    expect(tbAfter.resultCents).toBe(tbBefore.resultCents);
    expect(tbAfter.resultCents).toBe(5_500);

    const audit = await db.auditLog.findFirstOrThrow({ where: { action: "period.lock", entityId: (await period(2026, 12)).id } });
    expect(audit.after).toMatchObject({ yearEnd: { year: 2026, resultCents: 5_500 } });
    expect(await db.domainEvent.count({ where: { type: "FiscalYearClosed" } })).toBe(1);
  });

  it("closes only up to 31 December: the new year's income stays", async () => {
    await sys(
      (ctx) =>
        createAndIssueInvoice(ctx, {
          siteId: org.siteA.id,
          customerId,
          lines: [{ label: "Oil filter", quantity: 1, unitPriceExclVatCents: 2_000, departmentCode: "PARTS", revenueKey: "REVENUE_PARTS" }],
        }),
      new Date("2027-01-02"),
    );
    await lockYear();
    expect((await resultClassBalances())["707300"]).toBe(-2_000);
  });

  it("reopening December reverses the close, and locking it again closes the year anew", async () => {
    await lockYear();
    await sys(async (ctx) => reopenPeriod(ctx, (await period(2026, 12)).id, "late supplier invoice"), JAN_4);
    let entries = await closings();
    expect(entries).toHaveLength(4);
    expect(entries.filter((e) => e.reversalOfId)).toHaveLength(2);
    expect(await balanceOf("120000")).toBe(0);
    expect(await balanceOf("129000")).toBe(0);
    expect((await resultClassBalances())["706100"]).toBe(-14_250);
    // The P&L never sees the close nor its reversal.
    expect((await sys((ctx) => getProfitAndLoss(ctx, year2026), JAN_4)).total.resultCents).toBe(5_500);

    // A late December cost, then the year is closed again with it.
    await sys(
      (ctx) =>
        postManualEntry(ctx, {
          journalCode: "OD",
          siteId: org.siteA.id,
          entryDate: "2026-12-20",
          label: "Late phone bill",
          lines: [
            { accountCode: "626000", debitCents: 500, departmentCode: "OVERHEAD" },
            { accountCode: "512100", creditCents: 500 },
          ],
        }),
      JAN_4,
    );
    await sys(async (ctx) => lockPeriod(ctx, (await period(2026, 12)).id), JAN_4);
    entries = await closings();
    expect(entries).toHaveLength(6);
    expect(await balanceOf("120000", { siteId: org.siteA.id })).toBe(-15_000);
    expect(Object.values(await resultClassBalances()).every((b) => b === 0)).toBe(true);
  });

  it("the 2027 FEC opens with the à-nouveaux; the 2026 FEC leaves the close out", async () => {
    await lockYear();
    const fec2027 = await sys((ctx) => getFecExport(ctx, 2027), JAN_4);
    const rows = fecRows(fec2027.content);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.journal === "AN" && r.number === "AN-2027-000000" && r.date === "20270101")).toBe(true);
    expect(fec2027.debitCents).toBe(fec2027.creditCents);
    const byAccount = (code: string) => rows.filter((r) => r.account === code);
    expect(byAccount("120000")).toEqual([expect.objectContaining({ debit: "0,00", credit: "155,00" })]);
    expect(byAccount("129000")).toEqual([expect.objectContaining({ debit: "100,00", credit: "0,00" })]);
    // The unpaid invoice is brought forward on the customer's own account.
    const customer = await db.customer.findUniqueOrThrow({ where: { id: customerId } });
    expect(byAccount("411000")).toEqual([expect.objectContaining({ aux: customer.accountCode, debit: "186,00" })]);
    expect(rows.some((r) => r.account.startsWith("6") || r.account.startsWith("7"))).toBe(false);

    const fec2026 = fecRows((await sys((ctx) => getFecExport(ctx, 2026), JAN_4)).content);
    const closingNumbers = new Set((await closings()).map((e) => e.number));
    expect(fec2026.some((r) => closingNumbers.has(r.number))).toBe(false);
    expect(fec2026.some((r) => r.journal === "AN")).toBe(false);
  });

  it("an unclosed year's result is still carried into the next FEC", async () => {
    const rows = fecRows((await sys((ctx) => getFecExport(ctx, 2027), JAN_4)).content);
    // 2026 never closed: no 6/7 lines brought forward, its net result goes to 120000 instead.
    expect(rows.filter((r) => r.account === "120000")).toEqual([expect.objectContaining({ credit: "55,00" })]);
    expect(rows.some((r) => r.account.startsWith("6") || r.account.startsWith("7"))).toBe(false);
    const debit = rows.reduce((s, r) => s + Number(r.debit.replace(",", ".")), 0);
    const credit = rows.reduce((s, r) => s + Number(r.credit.replace(",", ".")), 0);
    expect(debit).toBeCloseTo(credit, 2);
  });
});
