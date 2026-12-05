/**
 * Starting, restarting and finishing missions (D-089). Starting and asking a colleague open their own
 * transactions (the setup and the colleague act as other people), like the simulation runner.
 */
import { z } from "zod";
import { runCommand, type Actor, type ServiceContext } from "@/lib/context";
import { db } from "@/lib/db";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { can } from "@/lib/rbac";
import { parseInput } from "@/lib/validation";
import { isReadingStep } from "../domain/curriculum";
import { cleanAnswers, scoreQuiz } from "../domain/quiz";
import { MISSIONS } from "../domain/tracks";
import { runColleague } from "./colleagues";
import { runSetup } from "./scenarios";
import { evaluate, findRun, requireMission, runAcks } from "./shared";

/** A technical timestamp (when the trainee clicked), not a business date. */
const now = () => new Date(Date.now());

function requireTraining(actor: Actor) {
  if (!actor.isSystem && !can(actor.permissions, "training.course", "create")) throw new ForbiddenError("training.course", "create");
}

async function requireProfile(profileId: string) {
  const profile = await db.trainingProfile.findUnique({ where: { id: profileId } });
  if (!profile) throw new NotFoundError("TrainingProfile", profileId);
  return profile;
}

/** Missions that start from this one's records, directly or not. */
function descendants(missionKey: string): string[] {
  const out: string[] = [];
  for (const m of MISSIONS) if (m.inheritsFrom === missionKey) out.push(m.key, ...descendants(m.key));
  return out;
}

/** Create the mission's records and open the run. */
export async function startMission(actor: Actor, profileId: string, missionKey: string) {
  requireTraining(actor);
  const profile = await requireProfile(profileId);
  const mission = requireMission(missionKey);
  if (await findRun(db, profileId, missionKey)) throw new ConflictError("This mission is already started");

  let bindings: Record<string, string> = {};
  if (mission.inheritsFrom) {
    const parent = await findRun(db, profileId, mission.inheritsFrom);
    const evaluated = parent ? await evaluate(db, parent, actor.userId) : null;
    if (!evaluated?.progress.done) throw new ConflictError("Finish the previous mission first");
    bindings = evaluated.progress.bindings;
  }
  if (mission.setup) {
    bindings = { ...bindings, ...(await runSetup(mission.setup, { siteId: profile.siteId, trainee: actor, seed: `${profileId}:${missionKey}:${Date.now()}` })) };
  }
  return runCommand({ actor, siteId: profile.siteId }, async (ctx) => {
    const run = await ctx.tx.trainingRun.create({ data: { profileId, missionId: missionKey, siteId: profile.siteId, userId: actor.userId, setup: bindings } });
    await ctx.tx.trainingProfile.update({ where: { id: profileId }, data: { activeMissionId: missionKey } });
    await ctx.audit({ action: "training_run.start", entityType: "TrainingRun", entityId: run.id, after: { missionId: missionKey, bindings } });
    return run;
  });
}

/** Start again from fresh records; missions that continued from this one start again too. */
export async function restartMission(actor: Actor, profileId: string, missionKey: string) {
  requireTraining(actor);
  requireMission(missionKey);
  await runCommand({ actor }, async (ctx) => {
    const runs = await ctx.tx.trainingRun.findMany({ where: { profileId, missionId: { in: [missionKey, ...descendants(missionKey)] } } });
    await ctx.tx.trainingRun.deleteMany({ where: { id: { in: runs.map((r) => r.id) } } });
    for (const r of runs) await ctx.audit({ action: "training_run.restart", entityType: "TrainingRun", entityId: r.id, before: { missionId: r.missionId } });
  });
  return startMission(actor, profileId, missionKey);
}

/** Show this started mission in the panel. */
export async function focusMission(ctx: ServiceContext, profileId: string, missionKey: string) {
  ctx.require("training.course", "view");
  if (!(await findRun(ctx.tx, profileId, missionKey))) throw new NotFoundError("TrainingRun", missionKey);
  await ctx.tx.trainingProfile.update({ where: { id: profileId }, data: { activeMissionId: missionKey } });
  await ctx.audit({ action: "training_profile.focus", entityType: "TrainingProfile", entityId: profileId, after: { missionId: missionKey } });
}

/** A reading step read (Next) or its screen opened. */
export async function acknowledgeStep(ctx: ServiceContext, profileId: string, missionKey: string, stepKey: string) {
  ctx.require("training.course", "create");
  const mission = requireMission(missionKey);
  const step = mission.steps.find((s) => s.key === stepKey);
  if (!step || !isReadingStep(step)) throw new ConflictError("This step ticks itself when the DMS records the action");
  const run = await findRun(ctx.tx, profileId, missionKey);
  if (!run) throw new NotFoundError("TrainingRun", missionKey);
  const acks = runAcks(run);
  if (acks[stepKey] !== undefined) return run;
  const saved = await ctx.tx.trainingRun.update({ where: { id: run.id }, data: { acks: { ...acks, [stepKey]: Date.now() } } });
  await ctx.audit({ action: "training_run.ack", entityType: "TrainingRun", entityId: run.id, after: { step: stepKey } });
  return saved;
}

const answersSchema = z.record(z.string(), z.string());

/** Answer the knowledge check once every step is done; the mission is then finished. */
export async function answerQuiz(ctx: ServiceContext, profileId: string, missionKey: string, input: Record<string, string>) {
  ctx.require("training.course", "create");
  const answers = parseInput(answersSchema, input);
  const run = await findRun(ctx.tx, profileId, missionKey);
  if (!run) throw new NotFoundError("TrainingRun", missionKey);
  const { mission, progress } = await evaluate(ctx.tx, run, ctx.actor.userId);
  if (!progress.done) throw new ConflictError("Finish the mission's steps first");
  const clean = cleanAnswers(mission.quiz, answers);
  if (Object.keys(clean).length < mission.quiz.length) throw new ConflictError("Answer every question");
  const result = scoreQuiz(mission.quiz, clean);
  await ctx.tx.trainingRun.update({ where: { id: run.id }, data: { quiz: { answers: clean, correct: result.correct, total: result.total }, completedAt: run.completedAt ?? now() } });
  await ctx.audit({ action: "training_run.quiz", entityType: "TrainingRun", entityId: run.id, after: { correct: result.correct, total: result.total } });
  return result;
}

/** The current step is a colleague's job: they do it now. */
export async function askColleague(actor: Actor, profileId: string, missionKey: string, stepKey: string) {
  requireTraining(actor);
  const run = await findRun(db, profileId, missionKey);
  if (!run) throw new NotFoundError("TrainingRun", missionKey);
  const { mission, progress } = await evaluate(db, run, actor.userId);
  const step = mission.steps[progress.current];
  if (!step || step.key !== stepKey) throw new ConflictError("This step is not the current one");
  if (!step.colleague) throw new ConflictError("This step is yours to do");
  await runColleague(step.colleague.script, step.colleague.role, { siteId: run.siteId, bindings: progress.bindings, traineeId: actor.userId });
}
