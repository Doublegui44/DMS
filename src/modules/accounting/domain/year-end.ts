/**
 * Fiscal year end (pure, D-095). Locking the last period of a year closes it: one entry per site
 * brings every income and expense account (classes 6 and 7, as the P&L reads them) back to zero and
 * carries the net into the result account (profit or loss). The ledger keeps running balances, so
 * the balance-sheet accounts need no re-posting; the next year's FEC states them as à-nouveaux.
 */
import { sumCents, type Cents } from "@/lib/money";
import type { DepartmentCode, DraftLine, EntryDraft, PartyType } from "./entry";

/** Source type of closing entries and of their reversals. Reports leave them out (P&L, trial balance). */
export const YEAR_END_SOURCE = "YEAR_END";

export const isResultClass = (accountCode: string) => accountCode.startsWith("6") || accountCode.startsWith("7");

export function lastDayOfYear(year: number): Date {
  return new Date(Date.UTC(year, 11, 31));
}

export function firstDayOfYear(year: number): Date {
  return new Date(Date.UTC(year, 0, 1));
}

export interface ResultBalance {
  accountCode: string;
  departmentCode: DepartmentCode | null;
  debitCents: Cents;
  creditCents: Cents;
}

/** The year's result from its income and expense movements: positive = profit. */
export function yearResult(balances: ResultBalance[]): Cents {
  return sumCents(balances.filter((b) => isResultClass(b.accountCode)).map((b) => b.creditCents - b.debitCents));
}

/**
 * The closing entry of one site's year: each income and expense balance (per account and department)
 * reversed, and the net to YEAR_RESULT_PROFIT (credit) or YEAR_RESULT_LOSS (debit).
 * Null when every balance is already zero.
 */
export function buildYearEndEntry(args: { siteId: string; year: number; journalCode: string; balances: ResultBalance[] }): EntryDraft | null {
  const label = `Year-end close ${args.year}`;
  const lines: DraftLine[] = [];
  for (const b of [...args.balances].sort((x, y) => x.accountCode.localeCompare(y.accountCode) || (x.departmentCode ?? "").localeCompare(y.departmentCode ?? ""))) {
    if (!isResultClass(b.accountCode)) continue;
    const net = b.debitCents - b.creditCents;
    if (net === 0) continue;
    lines.push({
      account: { code: b.accountCode },
      debitCents: net < 0 ? -net : 0,
      creditCents: net > 0 ? net : 0,
      label,
      departmentCode: b.departmentCode,
    });
  }
  if (!lines.length) return null;
  const result = yearResult(args.balances);
  if (result > 0) lines.push({ account: { key: "YEAR_RESULT_PROFIT" }, debitCents: 0, creditCents: result, label: `Result ${args.year} (profit)` });
  if (result < 0) lines.push({ account: { key: "YEAR_RESULT_LOSS" }, debitCents: -result, creditCents: 0, label: `Result ${args.year} (loss)` });
  return {
    journalCode: args.journalCode,
    siteId: args.siteId,
    entryDate: lastDayOfYear(args.year),
    label,
    sourceType: YEAR_END_SOURCE,
    sourceId: String(args.year),
    lines,
  };
}

export interface LedgerBalance {
  accountCode: string;
  partyType: PartyType | null;
  partyId: string | null;
  debitCents: Cents;
  creditCents: Cents;
}

/**
 * What a year opens with (à-nouveaux): the balance of every balance-sheet account, per party on
 * auxiliary accounts, at the end of the previous year. Income and expense balances left over (a year
 * that was never closed) come back as one result to carry: positive = profit. The lines and the
 * result always net to zero together. Amounts: positive = debit.
 */
export function carriedForward(balances: LedgerBalance[]): { lines: { accountCode: string; partyType: PartyType | null; partyId: string | null; amountCents: Cents }[]; resultCents: Cents } {
  const lines = balances
    .filter((b) => !isResultClass(b.accountCode))
    .map((b) => ({ accountCode: b.accountCode, partyType: b.partyType, partyId: b.partyId, amountCents: b.debitCents - b.creditCents }))
    .filter((l) => l.amountCents !== 0)
    .sort((a, b) => a.accountCode.localeCompare(b.accountCode) || (a.partyId ?? "").localeCompare(b.partyId ?? ""));
  const resultCents = sumCents(balances.filter((b) => isResultClass(b.accountCode)).map((b) => b.creditCents - b.debitCents));
  return { lines, resultCents };
}
