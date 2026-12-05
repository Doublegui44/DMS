import type { Prisma } from "@prisma/client";
import { loadActor } from "@/lib/actor";
import type { Actor } from "@/lib/context";
import { db, type Tx } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import type { RoleKey } from "@/modules/admin";
import type { Mission } from "../domain/curriculum";
import { evaluateRun, type Fact, type MissionProgress } from "../domain/progress";
import { findMission } from "../domain/tracks";

export const TRAINEE_COOKIE = "dms_trainee";

export function requireMission(key: string): Mission {
  const mission = findMission(key);
  if (!mission) throw new NotFoundError("Mission", key);
  return mission;
}

/** The active colleague holding a role at a site (or group-wide), the first by email. */
export async function colleagueFor(roleKey: RoleKey, siteId: string, exceptUserId?: string | null): Promise<Actor | null> {
  const grants = await db.userRole.findMany({
    where: { role: { key: roleKey }, user: { active: true, ...(exceptUserId ? { id: { not: exceptUserId } } : {}) }, OR: [{ siteId }, { siteId: null }] },
    include: { user: { select: { id: true, email: true } } },
  });
  grants.sort((a, b) => Number(a.siteId === null) - Number(b.siteId === null) || a.user.email.localeCompare(b.user.email));
  return grants.length ? loadActor(grants[0].user.id) : null;
}

/** Whether an actor holds a role at the site (or group-wide). */
export async function holdsRole(userId: string | null, roleKey: RoleKey, siteId: string): Promise<boolean> {
  if (!userId) return false;
  return (await db.userRole.count({ where: { userId, role: { key: roleKey }, OR: [{ siteId }, { siteId: null }] } })) > 0;
}

const record = (v: Prisma.JsonValue | null): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

const stringRecord = (v: Prisma.JsonValue | null): Record<string, string> =>
  Object.fromEntries(Object.entries(record(v)).filter((e): e is [string, string] => typeof e[1] === "string"));

const numberRecord = (v: Prisma.JsonValue | null): Record<string, number> =>
  Object.fromEntries(Object.entries(record(v)).filter((e): e is [string, number] => typeof e[1] === "number"));

/** Domain events and audit rows a mission's rules look at, written since the run started. */
export async function loadFacts(tx: Tx, mission: Mission, since: Date): Promise<Fact[]> {
  const types = [...new Set(mission.steps.flatMap((s) => (s.rule.kind === "event" ? [s.rule.type] : [])))];
  const actions = [...new Set(mission.steps.flatMap((s) => (s.rule.kind === "audit" ? [s.rule.action] : [])))];
  const [events, audits] = await Promise.all([
    types.length ? tx.domainEvent.findMany({ where: { type: { in: types }, createdAt: { gte: since } }, orderBy: { createdAt: "asc" }, take: 5000 }) : [],
    actions.length ? tx.auditLog.findMany({ where: { action: { in: actions }, at: { gte: since } }, orderBy: { at: "asc" }, take: 5000 }) : [],
  ]);
  return [
    ...events.map((e) => ({ id: e.id, kind: "event" as const, name: e.type, at: e.createdAt.getTime(), userId: e.userId, txId: e.txId?.toString() ?? null, entityId: e.aggregateId, data: record(e.payload) })),
    ...audits.map((a) => ({ id: a.id, kind: "audit" as const, name: a.action, at: a.at.getTime(), userId: a.userId, txId: a.txId?.toString() ?? null, entityId: a.entityId, data: record(a.after) })),
  ];
}

export type RunRow = Prisma.TrainingRunGetPayload<object>;

export interface EvaluatedRun {
  run: RunRow;
  mission: Mission;
  progress: MissionProgress;
}

/** A run's progress, as of now, for the signed-in user. */
export async function evaluate(tx: Tx, run: RunRow, userId: string | null): Promise<EvaluatedRun> {
  const mission = requireMission(run.missionId);
  const facts = await loadFacts(tx, mission, run.startedAt);
  const progress = evaluateRun(mission, { startedAt: run.startedAt.getTime(), bindings: stringRecord(run.setup), acks: numberRecord(run.acks), userId }, facts);
  return { run, mission, progress };
}

export async function findRun(tx: Tx, profileId: string, missionId: string) {
  return tx.trainingRun.findUnique({ where: { profileId_missionId: { profileId, missionId } } });
}

export const runAcks = (run: RunRow) => numberRecord(run.acks);
export const runBindings = (run: RunRow) => stringRecord(run.setup);
