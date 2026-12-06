import type { Prisma } from "@prisma/client";
import type { ServiceContext } from "@/lib/context";
import type { Tx } from "@/lib/db";
import { buildReversal, type DepartmentCode } from "../domain/entry";
import { buildYearEndEntry, firstDayOfYear, lastDayOfYear, YEAR_END_SOURCE, yearResult } from "../domain/year-end";
import { postEntry } from "./posting";

declare module "@/lib/events" {
  interface DomainEventMap {
    FiscalYearClosed: { year: number; resultCents: number; entries: string[] };
    FiscalYearReopened: { year: number; reversals: string[] };
  }
}

/** Journal the closing entries are posted in. */
const CLOSING_JOURNAL = "OD";

/** Journal lines outside the year-end close: what the P&L, gross margin and trial balance read (D-095). */
export const notYearEnd: Prisma.JournalLineWhereInput = {
  entry: { OR: [{ sourceType: null }, { sourceType: { not: YEAR_END_SOURCE } }] },
};

const resultClass: Prisma.JournalLineWhereInput = { OR: [{ accountCode: { startsWith: "6" } }, { accountCode: { startsWith: "7" } }] };

/** The year's result before closing, all sites: what locking December will carry. */
export async function yearResultBeforeClose(tx: Tx, year: number): Promise<number> {
  const sums = await tx.journalLine.groupBy({
    by: ["accountCode"],
    where: { ...resultClass, ...notYearEnd, entryDate: { gte: firstDayOfYear(year), lte: lastDayOfYear(year) } },
    _sum: { debitCents: true, creditCents: true },
  });
  return yearResult(sums.map((s) => ({ accountCode: s.accountCode, departmentCode: null, debitCents: s._sum.debitCents ?? 0, creditCents: s._sum.creditCents ?? 0 })));
}

/** Closing entries of a year still in force (not reversed, not reversals themselves). */
function activeClosings(tx: Tx, year: number) {
  return tx.journalEntry.findMany({
    where: { sourceType: YEAR_END_SOURCE, sourceId: String(year), reversalOfId: null, reversedBy: { is: null } },
    include: { lines: { orderBy: { lineNo: "asc" } } },
    orderBy: { number: "asc" },
  });
}

/**
 * Close a fiscal year: one entry per site, dated 31 December, bringing every income and expense
 * balance up to that day back to zero and carrying the net to the result account. Called by
 * `lockPeriod` while December is still open; does nothing if the year is already closed.
 */
export async function closeFiscalYear(ctx: ServiceContext, year: number) {
  if ((await activeClosings(ctx.tx, year)).length) return null;
  // Every income and expense movement up to the year end, earlier closings included, so a year
  // that was never closed is carried too and the accounts start the next year at zero.
  const sums = await ctx.tx.journalLine.groupBy({
    by: ["siteId", "accountCode", "departmentCode"],
    where: { ...resultClass, entryDate: { lte: lastDayOfYear(year) } },
    _sum: { debitCents: true, creditCents: true },
    orderBy: [{ siteId: "asc" }, { accountCode: "asc" }],
  });
  const sites = [...new Set(sums.map((s) => s.siteId))];
  const entries: string[] = [];
  let resultCents = 0;
  for (const siteId of sites) {
    const balances = sums
      .filter((s) => s.siteId === siteId)
      .map((s) => ({ accountCode: s.accountCode, departmentCode: s.departmentCode as DepartmentCode | null, debitCents: s._sum.debitCents ?? 0, creditCents: s._sum.creditCents ?? 0 }));
    const draft = buildYearEndEntry({ siteId, year, journalCode: CLOSING_JOURNAL, balances });
    if (!draft) continue;
    const entry = await postEntry(ctx, draft);
    entries.push(entry.number);
    resultCents += yearResult(balances);
  }
  await ctx.emit({ type: "FiscalYearClosed", aggregateType: "FiscalYear", aggregateId: String(year), payload: { year, resultCents, entries } });
  return { year, resultCents, entries };
}

/** Undo a year's close when December is reopened: each closing entry reversed on 31 December. */
export async function reopenFiscalYear(ctx: ServiceContext, year: number) {
  const closings = await activeClosings(ctx.tx, year);
  const reversals: string[] = [];
  for (const c of closings) {
    const draft = buildReversal({ id: c.id, number: c.number, journalCode: c.journalCode, siteId: c.siteId, lines: c.lines.map((l) => ({ ...l })) }, lastDayOfYear(year), `year ${year} reopened`);
    const reversal = await postEntry(ctx, { ...draft, sourceType: YEAR_END_SOURCE, sourceId: String(year), reversalOfId: c.id });
    reversals.push(reversal.number);
  }
  if (reversals.length) {
    await ctx.emit({ type: "FiscalYearReopened", aggregateType: "FiscalYear", aggregateId: String(year), payload: { year, reversals } });
  }
  return reversals;
}
