"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { DEMO_MODE, signIn } from "@/auth";
import { db } from "@/lib/db";
import { getUiLocale } from "@/i18n/current";
import { translateActionResult } from "@/i18n/server-messages";
import { command, longCommand, query } from "@/lib/session";
import { formDataToObject } from "@/lib/validation";
import type { ActionResult } from "@/lib/errors";
import type { FormState } from "@/components/shared/form";
import {
  acknowledgeStep,
  answerQuiz,
  askColleague,
  createProfile,
  focusMission,
  findMission,
  getStepEffects,
  getTrainingPanel,
  resolvePath,
  restartMission,
  startMission,
  TRAINEE_COOKIE,
  type StepEffects,
  type TrainingPanel,
} from "@/modules/training";

/** Whether the training panel is open (a cookie, so the server renders it as the trainee left it). */
const PANEL_COOKIE = "dms_training_panel";
const YEAR = 60 * 60 * 24 * 365;

async function traineeId(): Promise<string | null> {
  return (await cookies()).get(TRAINEE_COOKIE)?.value ?? null;
}

/** An error raised here rather than by a service, in the UI language like `command()`'s. */
async function fail<T>(code: string, message: string): Promise<ActionResult<T>> {
  return translateActionResult({ ok: false, error: { code, message } }, await getUiLocale()) as ActionResult<T>;
}

const noProfile = <T>() => fail<T>("not_found", "Start your training on the Training page first");

export async function createProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const res = await command((ctx) => createProfile(ctx, formDataToObject(fd) as never));
  if (!res.ok) return res;
  const jar = await cookies();
  jar.set(TRAINEE_COOKIE, res.data.id, { path: "/", sameSite: "lax", httpOnly: true, maxAge: YEAR });
  jar.set(PANEL_COOKIE, "open", { path: "/", sameSite: "lax", maxAge: YEAR });
  revalidatePath("/", "layout");
  return { ok: true, data: { id: res.data.id, redirectTo: "/training" } };
}

/** Forget this browser's trainee (someone else trains on this computer). */
export async function leaveTrainingAction(): Promise<FormState> {
  (await cookies()).delete(TRAINEE_COOKIE);
  revalidatePath("/", "layout");
  return { ok: true, data: { redirectTo: "/training" } };
}

/** Where a freshly started mission takes the trainee: its first step's screen. */
function firstHref(missionKey: string, bindings: unknown): string | undefined {
  const mission = findMission(missionKey);
  const step = mission?.steps[0];
  const path = step?.href ?? (step?.rule.kind === "visit" ? step.rule.path : undefined);
  if (!path) return undefined;
  return resolvePath(path, (bindings ?? {}) as Record<string, string>) ?? undefined;
}

export async function startMissionAction(missionKey: string): Promise<FormState> {
  const profileId = await traineeId();
  if (!profileId) return noProfile();
  const res = await longCommand((actor) => startMission(actor, profileId, missionKey));
  if (!res.ok) return res;
  (await cookies()).set(PANEL_COOKIE, "open", { path: "/", sameSite: "lax", maxAge: YEAR });
  revalidatePath("/", "layout");
  return { ok: true, data: { id: res.data.id, redirectTo: firstHref(missionKey, res.data.setup) } };
}

export async function restartMissionAction(missionKey: string): Promise<FormState> {
  const profileId = await traineeId();
  if (!profileId) return noProfile();
  const res = await longCommand((actor) => restartMission(actor, profileId, missionKey));
  if (!res.ok) return res;
  revalidatePath("/", "layout");
  return { ok: true, data: { id: res.data.id, redirectTo: firstHref(missionKey, res.data.setup) } };
}

/** Continue a started mission: the panel shows it, and the trainee goes to its current step. */
export async function focusMissionAction(missionKey: string): Promise<FormState> {
  const profileId = await traineeId();
  if (!profileId) return noProfile();
  const res = await command((ctx) => focusMission(ctx, profileId, missionKey));
  if (!res.ok) return res;
  (await cookies()).set(PANEL_COOKIE, "open", { path: "/", sameSite: "lax", maxAge: YEAR });
  revalidatePath("/", "layout");
  const panel = await panelAction();
  return { ok: true, data: { redirectTo: panel?.current?.href ?? undefined } };
}

/** The panel's "Next" mission: continue it if it was started, else start it. */
export async function openMissionAction(missionKey: string): Promise<FormState> {
  const focused = await focusMissionAction(missionKey);
  if (focused && !focused.ok && focused.error.code === "not_found") return startMissionAction(missionKey);
  return focused;
}

export async function ackStepAction(missionKey: string, stepKey: string): Promise<FormState> {
  const profileId = await traineeId();
  if (!profileId) return noProfile();
  const res = await command((ctx) => acknowledgeStep(ctx, profileId, missionKey, stepKey));
  return res.ok ? { ok: true, data: { id: res.data.id } } : res;
}

export async function answerQuizAction(missionKey: string, answers: Record<string, string>): Promise<ActionResult<{ correct: number; total: number }>> {
  const profileId = await traineeId();
  if (!profileId) return noProfile();
  const res = await command((ctx) => answerQuiz(ctx, profileId, missionKey, answers));
  if (res.ok) revalidatePath("/training");
  return res.ok ? { ok: true, data: { correct: res.data.correct, total: res.data.total } } : res;
}

export async function askColleagueAction(missionKey: string, stepKey: string): Promise<FormState> {
  const profileId = await traineeId();
  if (!profileId) return noProfile();
  const res = await longCommand((actor) => askColleague(actor, profileId, missionKey, stepKey));
  if (!res.ok) return res;
  revalidatePath("/", "layout");
  return { ok: true, data: {} };
}

/** The panel's content, read again after each navigation or action. */
export async function panelAction(): Promise<TrainingPanel | null> {
  const profileId = await traineeId();
  if (!profileId) return null;
  return query((ctx) => getTrainingPanel(ctx, profileId));
}

export async function effectsAction(missionKey: string, stepKey: string): Promise<StepEffects | null> {
  const profileId = await traineeId();
  if (!profileId) return null;
  return query((ctx) => getStepEffects(ctx, profileId, missionKey, stepKey));
}

export async function setPanelOpenAction(open: boolean): Promise<void> {
  (await cookies()).set(PANEL_COOKIE, open ? "open" : "closed", { path: "/", sameSite: "lax", maxAge: YEAR });
}

/**
 * Demo mode: sign in as the mission's job holder at its site and go straight back to the step.
 * Nothing else changes; the trainee cookie keeps the progress.
 */
export async function continueAsRoleAction(): Promise<FormState> {
  if (!DEMO_MODE) return fail("forbidden", "Switching user is only available in demo mode");
  const panel = await panelAction();
  if (!panel?.mission.role) return { ok: true, data: {} };
  const grant = await db.userRole.findFirst({
    where: { role: { key: panel.mission.role }, user: { active: true }, OR: [{ siteId: panel.mission.siteId }, { siteId: null }] },
    include: { user: { select: { email: true } } },
    orderBy: { user: { email: "asc" } },
  });
  if (!grant) return fail("not_found", "Nobody holds this job at the mission's site");
  await signIn("demo", { email: grant.user.email, redirectTo: panel.current?.href ?? "/training" });
  return { ok: true, data: {} };
}
