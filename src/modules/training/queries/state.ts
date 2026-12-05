/**
 * What the training page and the mission panel show (D-089). Serializable: the panel is a client
 * component and reads it through a server action.
 */
import type { ServiceContext } from "@/lib/context";
import type { RoleKey } from "@/modules/admin";
import { resolvePath, type Mission, type StepRule, type TrackKey } from "../domain/curriculum";
import { scoreQuiz } from "../domain/quiz";
import { nextMission, recommendedTracks, TRACKS } from "../domain/tracks";
import { colleagueName } from "../services/colleagues";
import { evaluate, holdsRole, type EvaluatedRun } from "../services/shared";

export interface MissionSummary {
  key: string;
  track: TrackKey;
  role: RoleKey | null;
  minutes: number;
  stepCount: number;
  inheritsFrom: string | null;
  status: "new" | "active" | "done";
  stepsDone: number;
  quiz: { correct: number; total: number } | null;
}

export interface TrainingHome {
  profile: { id: string; name: string; roleKey: string; siteId: string } | null;
  recommended: TrackKey[];
  tracks: { key: TrackKey; missions: MissionSummary[]; next: string | null }[];
}

type QuizStored = { answers: Record<string, string>; correct: number; total: number };
const storedQuiz = (v: unknown): QuizStored | null => (v && typeof v === "object" && "answers" in v ? (v as QuizStored) : null);

async function profileRuns(ctx: ServiceContext, profileId: string): Promise<EvaluatedRun[]> {
  const runs = await ctx.tx.trainingRun.findMany({ where: { profileId }, orderBy: { startedAt: "asc" } });
  return Promise.all(runs.map((r) => evaluate(ctx.tx, r, ctx.actor.userId)));
}

function summary(mission: Mission, e: EvaluatedRun | undefined): MissionSummary {
  const quiz = storedQuiz(e?.run.quiz);
  return {
    key: mission.key,
    track: mission.track,
    role: mission.role,
    minutes: mission.minutes,
    stepCount: mission.steps.length,
    inheritsFrom: mission.inheritsFrom ?? null,
    status: !e ? "new" : e.run.completedAt ? "done" : "active",
    stepsDone: e ? e.progress.steps.filter((s) => s.status === "done").length : 0,
    quiz: quiz ? { correct: quiz.correct, total: quiz.total } : null,
  };
}

export async function getTrainingHome(ctx: ServiceContext, profileId: string | null): Promise<TrainingHome> {
  ctx.require("training.course", "view");
  const profile = profileId ? await ctx.tx.trainingProfile.findUnique({ where: { id: profileId } }) : null;
  const runs = profile ? await profileRuns(ctx, profile.id) : [];
  const byMission = new Map(runs.map((e) => [e.run.missionId, e]));
  const finished = new Set(runs.filter((e) => e.run.completedAt).map((e) => e.run.missionId));
  return {
    profile: profile && { id: profile.id, name: profile.name, roleKey: profile.roleKey, siteId: profile.siteId },
    recommended: profile ? recommendedTracks(profile.roleKey) : [],
    tracks: TRACKS.map((t) => ({ key: t.key, missions: t.missions.map((m) => summary(m, byMission.get(m.key))), next: nextMission(t, finished)?.key ?? null })),
  };
}

export interface PanelStep {
  key: string;
  status: "done" | "current" | "todo";
  skipped: boolean;
  /** Behind the scenes can be shown for it. */
  hasEffects: boolean;
}

export interface PanelCurrent {
  key: string;
  kind: StepRule["kind"];
  href: string | null;
  /** For a visit step: the pathname that ticks it. */
  visitPath: string | null;
  targets: string[];
  nav: string | null;
  /** False when the trainee's role cannot open the step's screen. */
  canOpen: boolean;
  colleague: { roleKey: RoleKey; name: string | null } | null;
  terms: string[];
  /** A reading step that shows behind the scenes of an earlier action. */
  effects: boolean;
}

export interface TrainingPanel {
  profile: { id: string; name: string };
  mission: { key: string; track: TrackKey; role: RoleKey | null; siteId: string };
  /** The trainee holds the mission's job (at its site). */
  roleOk: boolean;
  /** Arguments of the step texts: the mission's `show` bindings. */
  values: Record<string, string>;
  steps: PanelStep[];
  current: PanelCurrent | null;
  quiz: { questions: { key: string; options: string[] }[]; result: { correct: number; total: number; marks: Record<string, boolean>; answers: Record<string, string> } | null } | null;
  finished: boolean;
  /** The mission to do next on the same track, once this one is finished. */
  next: string | null;
}

/** The mission in progress: the last one started and not finished, else the last one finished. */
export async function getTrainingPanel(ctx: ServiceContext, profileId: string): Promise<TrainingPanel | null> {
  if (!ctx.can("training.course", "view")) return null;
  const profile = await ctx.tx.trainingProfile.findUnique({ where: { id: profileId } });
  if (!profile) return null;
  const run =
    (profile.activeMissionId ? await ctx.tx.trainingRun.findUnique({ where: { profileId_missionId: { profileId, missionId: profile.activeMissionId } } }) : null) ??
    (await ctx.tx.trainingRun.findFirst({ where: { profileId, completedAt: null }, orderBy: { startedAt: "desc" } })) ??
    (await ctx.tx.trainingRun.findFirst({ where: { profileId }, orderBy: { completedAt: "desc" } }));
  if (!run) return null;
  const { mission, progress } = await evaluate(ctx.tx, run, ctx.actor.userId);
  const step = progress.current >= 0 ? mission.steps[progress.current] : null;

  let current: PanelCurrent | null = null;
  if (step) {
    const colleague = step.colleague ? { roleKey: step.colleague.role, name: await colleagueName(step.colleague.script, step.colleague.role, { siteId: run.siteId, bindings: progress.bindings, traineeId: ctx.actor.userId }) } : null;
    current = {
      key: step.key,
      kind: step.rule.kind,
      href: step.href ? resolvePath(step.href, progress.bindings) : step.rule.kind === "visit" ? resolvePath(step.rule.path, progress.bindings) : null,
      visitPath: step.rule.kind === "visit" ? resolvePath(step.rule.path, progress.bindings) : null,
      targets: (step.targets ?? []).map((t) => resolvePath(t, progress.bindings)).filter((t): t is string => !!t),
      nav: step.nav ?? null,
      canOpen: !step.resource || ctx.can(step.resource, "view", run.siteId),
      colleague,
      terms: step.terms ?? [],
      effects: !!step.effects && !!progress.bindings[step.effects],
    };
  }

  const stored = storedQuiz(run.quiz);
  let next: string | null = null;
  if (run.completedAt) {
    const finished = new Set((await ctx.tx.trainingRun.findMany({ where: { profileId, completedAt: { not: null } }, select: { missionId: true } })).map((r) => r.missionId));
    const track = TRACKS.find((t) => t.key === mission.track)!;
    next = nextMission(track, finished)?.key ?? null;
  }
  return {
    profile: { id: profile.id, name: profile.name },
    mission: { key: mission.key, track: mission.track, role: mission.role, siteId: run.siteId },
    roleOk: !mission.role || ctx.actor.roleKeys.includes(mission.role) || (await holdsRole(ctx.actor.userId, mission.role, run.siteId)),
    values: Object.fromEntries((mission.show ?? []).map((k) => [k, progress.bindings[k] ?? "…"])),
    steps: mission.steps.map((s, i) => {
      const p = progress.steps[i];
      return { key: s.key, status: p.status, skipped: !!p.skipped, hasEffects: p.status === "done" && (!!p.txId || (!!s.effects && !!progress.bindings[s.effects])) };
    }),
    current,
    quiz: progress.done
      ? { questions: mission.quiz.map((q) => ({ key: q.key, options: q.options })), result: stored ? { ...scoreQuiz(mission.quiz, stored.answers), answers: stored.answers } : null }
      : null,
    finished: !!run.completedAt,
    next,
  };
}

/** Missions started and not finished, for the simulation screen's warning: a run moves everyone's business date. */
export async function getTrainingActivity(ctx: ServiceContext): Promise<{ runs: number; trainees: number }> {
  ctx.require("training.course", "view");
  const open = await ctx.tx.trainingRun.findMany({ where: { completedAt: null }, select: { profileId: true } });
  return { runs: open.length, trainees: new Set(open.map((r) => r.profileId)).size };
}

/** Whether the browser's trainee profile still exists (a reset or reseed deletes them all). */
export async function hasTrainingProfile(ctx: ServiceContext, profileId: string | null | undefined): Promise<boolean> {
  ctx.require("training.course", "view");
  return !!profileId && (await ctx.tx.trainingProfile.count({ where: { id: profileId } })) > 0;
}
