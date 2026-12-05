/**
 * Behind the scenes of one action (D-090): every row its command wrote shares a Postgres
 * transaction id, so one lookup finds the events, the journal entries and the stock movements.
 * Shown to any trainee, whatever their role, but only for the transactions of their own missions.
 */
import type { ServiceContext } from "@/lib/context";
import { NotFoundError } from "@/lib/errors";
import { evaluate, findRun, requireMission } from "../services/shared";

export interface StepEffects {
  activity: { id: string; kind: "event" | "audit"; code: string; userName: string | null }[];
  entries: {
    id: string;
    number: string;
    journalCode: string;
    label: string;
    lines: { accountCode: string; accountLabel: string; label: string; debitCents: number; creditCents: number }[];
  }[];
  partMoves: { id: string; partNumber: string; description: string; kind: string; qty: string; valueCents: number; pmpAfterCents: string }[];
  vehicleMoves: { id: string; movement: string; label: string; amountCents: number }[];
}

/** The transaction behind a step of the trainee's run, if any. */
async function stepTxId(ctx: ServiceContext, profileId: string, missionKey: string, stepKey: string): Promise<string | null> {
  const run = await findRun(ctx.tx, profileId, missionKey);
  if (!run) throw new NotFoundError("TrainingRun", missionKey);
  const { mission, progress } = await evaluate(ctx.tx, run, ctx.actor.userId);
  const i = mission.steps.findIndex((s) => s.key === stepKey);
  if (i < 0) return null;
  const step = mission.steps[i];
  if (step.effects) return progress.bindings[step.effects] ?? null;
  return progress.steps[i].txId ?? null;
}

export async function getStepEffects(ctx: ServiceContext, profileId: string, missionKey: string, stepKey: string): Promise<StepEffects | null> {
  ctx.require("training.course", "view");
  requireMission(missionKey);
  const tx = await stepTxId(ctx, profileId, missionKey, stepKey);
  return tx ? getTransactionEffects(ctx, BigInt(tx)) : null;
}

export async function getTransactionEffects(ctx: ServiceContext, txId: bigint): Promise<StepEffects> {
  const [events, audits, moves] = await Promise.all([
    ctx.tx.domainEvent.findMany({ where: { txId }, orderBy: { createdAt: "asc" } }),
    ctx.tx.auditLog.findMany({ where: { txId }, orderBy: { at: "asc" }, include: { user: { select: { firstName: true, lastName: true } } } }),
    ctx.tx.partMovement.findMany({ where: { txId }, orderBy: { createdAt: "asc" }, include: { stockItem: { select: { part: { select: { partNumber: true, description: true } } } } } }),
  ]);
  const userIds = [...new Set(events.map((e) => e.userId).filter((u): u is string => !!u))];
  const users = new Map((await ctx.tx.user.findMany({ where: { id: { in: userIds } }, select: { id: true, firstName: true, lastName: true } })).map((u) => [u.id, `${u.firstName} ${u.lastName}`]));
  const entryIds = events.flatMap((e) => {
    const p = e.payload as { entryId?: unknown };
    return e.type === "JournalEntryPosted" && typeof p.entryId === "string" ? [p.entryId] : [];
  });
  const entries = await ctx.tx.journalEntry.findMany({
    where: { id: { in: entryIds } },
    include: { lines: { orderBy: { lineNo: "asc" }, include: { account: { select: { label: true } } } } },
    orderBy: { number: "asc" },
  });
  return {
    activity: [
      ...events.map((e) => ({ id: e.id, kind: "event" as const, code: e.type, userName: e.userId ? users.get(e.userId) ?? null : null })),
      ...audits.filter((a) => !a.action.startsWith("training_")).map((a) => ({ id: a.id, kind: "audit" as const, code: a.action, userName: a.user ? `${a.user.firstName} ${a.user.lastName}` : null })),
    ],
    entries: entries.map((en) => ({
      id: en.id,
      number: en.number,
      journalCode: en.journalCode,
      label: en.label,
      lines: en.lines.map((l) => ({ accountCode: l.accountCode, accountLabel: l.account.label, label: l.label, debitCents: l.debitCents, creditCents: l.creditCents })),
    })),
    partMoves: moves.map((m) => ({
      id: m.id,
      partNumber: m.stockItem.part.partNumber,
      description: m.stockItem.part.description,
      kind: m.kind,
      qty: m.qty.toString(),
      valueCents: m.valueCents,
      pmpAfterCents: m.pmpAfterCents.toString(),
    })),
    vehicleMoves: events
      .filter((e) => e.type === "VehicleStockMoved")
      .map((e) => {
        const p = e.payload as { movement?: string; label?: string; amountCents?: number };
        return { id: e.id, movement: p.movement ?? "", label: p.label ?? "", amountCents: p.amountCents ?? 0 };
      }),
  };
}
