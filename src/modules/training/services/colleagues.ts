/**
 * What a colleague does for the trainee when a step is another job's (D-089): the real service,
 * run as that colleague, so every effect is the one the trainee would see in the dealership.
 */
import { loadActor } from "@/lib/actor";
import { runCommand, type Actor, type ServiceContext } from "@/lib/context";
import { db } from "@/lib/db";
import { ConflictError } from "@/lib/errors";
import type { RoleKey } from "@/modules/admin";
import { decideQuoteApproval, invoiceOrder, recordOrderPayment } from "@/modules/sales";
import { clockOff, clockOn, completeJob } from "@/modules/workshop";
import type { ColleagueScript } from "../domain/curriculum";
import { colleagueFor } from "./shared";

const DAY_START = 8 * 60;
const DAY_END = 18 * 60;

type Bindings = Record<string, string>;

export interface ColleagueEnv {
  siteId: string;
  bindings: Bindings;
  /** The trainee, never asked to play their own colleague. */
  traineeId: string | null;
}

function need(bindings: Bindings, name: string): string {
  const v = bindings[name];
  if (!v) throw new ConflictError("Do the previous steps first");
  return v;
}

async function colleague(role: RoleKey, env: ColleagueEnv): Promise<Actor> {
  const actor = (await colleagueFor(role, env.siteId, env.traineeId)) ?? (await colleagueFor(role, env.siteId));
  if (!actor) throw new ConflictError(`Nobody holds the ${role} role at this site`);
  return actor;
}

const as = <T>(actor: Actor, siteId: string, fn: (ctx: ServiceContext) => Promise<T>) => runCommand({ actor, siteId }, fn);

/** Who would act for a script, for the panel's "Ask …" button. */
export async function colleagueName(script: ColleagueScript, role: RoleKey, env: ColleagueEnv): Promise<string | null> {
  if (script === "approveQuote" && env.bindings.quote) {
    const approverRole = await pendingApproverRole(env.bindings.quote);
    if (approverRole) return (await colleagueFor(approverRole, env.siteId, env.traineeId))?.name ?? null;
  }
  return (await colleagueFor(role, env.siteId, env.traineeId))?.name ?? null;
}

async function pendingApproverRole(quoteId: string): Promise<RoleKey | null> {
  const request = await db.approvalRequest.findFirst({
    where: { entityType: "Quote", entityId: quoteId, status: "PENDING" },
    include: { rule: { include: { approverRole: { select: { key: true } } } } },
  });
  return (request?.rule.approverRole.key as RoleKey | undefined) ?? null;
}

const SCRIPTS: Record<ColleagueScript, (env: ColleagueEnv, role: RoleKey) => Promise<void>> = {
  /** The manager the discount needs (sales manager, or dealer principal above 10 %) approves it. */
  async approveQuote(env) {
    const quoteId = need(env.bindings, "quote");
    const role = await pendingApproverRole(quoteId);
    if (!role) throw new ConflictError("This quote is not waiting for approval");
    await as(await colleague(role, env), env.siteId, (ctx) => decideQuoteApproval(ctx, quoteId, "APPROVE", "Approved: the margin holds with the trade-in."));
  },

  /** The sales manager issues the invoice (sales administration). */
  async invoiceOrder(env, role) {
    const orderId = need(env.bindings, "order");
    await as(await colleague(role, env), env.siteId, (ctx) => invoiceOrder(ctx, orderId));
  },

  /** The customer's bank transfer for what is still due arrives. */
  async orderPayment(env, role) {
    const orderId = need(env.bindings, "order");
    const order = await db.salesOrder.findUnique({ where: { id: orderId }, include: { invoice: { select: { totalInclVatCents: true, paidCents: true } } } });
    if (!order?.invoice) throw new ConflictError("The order is not invoiced yet");
    const due = order.invoice.totalInclVatCents - order.invoice.paidCents;
    if (due <= 0) throw new ConflictError("Nothing is due on this order");
    await as(await colleague(role, env), env.siteId, (ctx) => recordOrderPayment(ctx, orderId, { amountCents: due, method: "TRANSFER", reference: "Bank transfer" }));
  },

  /** The technician clocks each job ready for work, about its standard time, and marks it done. */
  async technicianWork(env) {
    const roId = need(env.bindings, "ro");
    const ro = await db.repairOrder.findUnique({
      where: { id: roId },
      include: { jobs: { where: { status: "OPEN", approval: { in: ["NOT_REQUIRED", "APPROVED"] } }, include: { labourLines: { select: { billedCentiHours: true } } }, orderBy: { lineNo: "asc" } } },
    });
    if (!ro) throw new ConflictError("Check the car in first");
    if (!ro.jobs.length) throw new ConflictError("No job is ready for the workshop");
    const technicians = await db.technician.findMany({ where: { siteId: env.siteId, active: true }, orderBy: { userId: "asc" } });
    const techId = ro.jobs.find((j) => j.technicianId)?.technicianId ?? technicians.find((t) => t.userId !== env.traineeId)?.userId ?? technicians[0]?.userId;
    if (!techId) throw new ConflictError("This workshop has no technician");
    const tech = await loadActor(techId);
    if (!tech) throw new ConflictError("This workshop has no technician");
    await as(tech, env.siteId, async (ctx) => {
      const last = await ctx.tx.clocking.aggregate({ where: { technicianId: techId, businessDate: ctx.businessDate }, _max: { endMinute: true, startMinute: true } });
      let minute = Math.max(DAY_START, (last._max.endMinute ?? last._max.startMinute ?? DAY_START) + 5);
      for (const job of ro.jobs) {
        const billed = job.labourLines.reduce((s, l) => s + l.billedCentiHours, 0);
        if (billed > 0) {
          const start = Math.min(minute, DAY_END - 15);
          const end = Math.min(DAY_END, start + Math.max(15, Math.round((billed * 60) / 100)));
          await clockOn(ctx, { jobId: job.id, technicianId: techId, time: start });
          await clockOff(ctx, { technicianId: techId, time: end });
          minute = end + 5;
        }
        await completeJob(ctx, roId, job.id);
      }
    });
  },
};

export async function runColleague(script: ColleagueScript, role: RoleKey, env: ColleagueEnv): Promise<void> {
  await SCRIPTS[script](env, role);
}

export const COLLEAGUE_SCRIPTS = Object.keys(SCRIPTS) as ColleagueScript[];
