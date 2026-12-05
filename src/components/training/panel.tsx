"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, Circle, CircleDot, Crosshair, GraduationCap, RotateCcw, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CHANGED_EVENT } from "@/lib/client-events";
import type { TrainingPanel as Panel } from "@/modules/training";
import { ackStepAction, askColleagueAction, continueAsRoleAction, openMissionAction, panelAction, restartMissionAction, setPanelOpenAction } from "@/app/(app)/training/actions";
import { useHighlight, showMe } from "./highlight";
import { useRich } from "./rich";
import { Effects } from "./effects";
import { Quiz } from "./quiz";

const POLL_MS = 5000;

/**
 * The mission panel docked beside every screen (D-089): the current step, why it matters, what to do,
 * the element to use outlined on the page, and what each completed action did behind the scenes.
 */
export function TrainingPanel({ initial, initialOpen, demoMode }: { initial: Panel | null; initialOpen: boolean; demoMode: boolean }) {
  const t = useTranslations("trainingUi");
  const tc = useTranslations("training");
  const tRoles = useTranslations("roles");
  const rich = useRich();
  const pathname = usePathname();
  const router = useRouter();
  const [panel, setPanel] = useState(initial);
  const [open, setOpen] = useState(initialOpen);
  const [effectsOf, setEffectsOf] = useState<string | null>(null);
  const [showStory, setShowStory] = useState(true);
  const [pending, start] = useTransition();
  const lastCurrent = useRef<string | null>(initial?.current?.key ?? null);

  useEffect(() => setPanel(initial), [initial]);

  const refresh = useCallback(async () => {
    const next = await panelAction();
    setPanel(next);
  }, []);

  // Read again on every navigation and after every successful action.
  useEffect(() => {
    void refresh();
  }, [pathname, refresh]);
  useEffect(() => {
    const onChange = () => void refresh();
    window.addEventListener(CHANGED_EVENT, onChange);
    return () => window.removeEventListener(CHANGED_EVENT, onChange);
  }, [refresh]);

  const current = panel?.current ?? null;
  const missionKey = panel?.mission.key ?? "";
  const waitingForAction = !!current && (current.kind === "event" || current.kind === "audit");

  // Actions done in forms that do not announce themselves are caught by a slow poll.
  useEffect(() => {
    if (!open || !waitingForAction) return;
    const id = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [open, waitingForAction, current?.key, refresh]);

  // Going to the screen is the step, when the trainee follows a link to it (the panel's, the menu's or
  // the page's). Landing on it any other way (the mission starts there, a form redirects there, a reload)
  // leaves Next instead, so the step's text is read before it ticks.
  const stepId = current ? `${missionKey}:${current.key}` : null;
  const followed = useRef<string | null>(null);
  useEffect(() => {
    if (current?.kind !== "visit" || !current.visitPath) return;
    const target = current.visitPath;
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (link instanceof HTMLAnchorElement && new URL(link.href, window.location.href).pathname === target) followed.current = stepId;
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [current?.kind, current?.visitPath, stepId]);
  useEffect(() => {
    if (current?.kind !== "visit" || !current.canOpen || current.visitPath !== pathname || followed.current !== stepId) return;
    followed.current = null;
    void ackStepAction(missionKey, current.key).then(() => refresh());
  }, [current?.kind, current?.key, current?.visitPath, current?.canOpen, pathname, missionKey, stepId, refresh]);

  // When an action step completes, open what it did.
  useEffect(() => {
    const prev = lastCurrent.current;
    lastCurrent.current = current?.key ?? null;
    if (!prev || prev === current?.key) return;
    const done = panel?.steps.find((s) => s.key === prev);
    if (done?.status === "done" && done.hasEffects) setEffectsOf(prev);
  }, [current?.key, panel?.steps]);

  const hrefPath = current?.href?.split("?")[0] ?? null;
  const onPage = !hrefPath || hrefPath === pathname;
  const targets = current ? [...current.targets, ...(!onPage && current.nav ? [`nav-${current.nav}`] : [])] : [];
  useHighlight(targets, open && !!panel && !panel.finished);

  if (!panel) return null;

  const toggle = (value: boolean) => {
    setOpen(value);
    void setPanelOpenAction(value);
  };

  const run = (fn: () => Promise<{ ok: boolean; error?: { message: string }; data?: { redirectTo?: string } } | null | void>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res && !res.ok) toast.error(res.error?.message ?? "");
      else {
        if (res && res.data?.redirectTo) router.push(res.data.redirectTo);
        else router.refresh();
        after?.();
      }
      await refresh();
    });

  const doneCount = panel.steps.filter((s) => s.status === "done").length;
  const m = panel.mission.key;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => toggle(true)}
        className="hidden w-9 shrink-0 flex-col items-center gap-2 border-l bg-card py-3 text-xs text-muted-foreground hover:text-foreground md:flex"
        aria-label={t("openPanel")}
        data-testid="training-panel-open"
      >
        <GraduationCap className="size-4 text-[var(--training)]" />
        <span className="[writing-mode:vertical-rl]">
          {t("panelTitle")} · {doneCount}/{panel.steps.length}
        </span>
      </button>
    );
  }

  return (
    <aside className="hidden w-80 shrink-0 flex-col border-l bg-card md:flex" aria-label={t("panelTitle")} data-testid="training-panel">
      <div className="flex items-start gap-2 border-b px-3 py-2.5">
        <GraduationCap className="mt-0.5 size-4 shrink-0 text-[var(--training)]" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{tc(`tracks.${panel.mission.track}.title`)}</div>
          <div className="text-sm font-semibold leading-tight">{tc(`missions.${m}.title`)}</div>
          <div className="mt-1 h-1 overflow-hidden rounded bg-muted">
            <div className="h-full bg-[var(--training)] transition-all" style={{ width: `${(100 * doneCount) / panel.steps.length}%` }} />
          </div>
        </div>
        <Button variant="ghost" size="icon" className="size-7" onClick={() => toggle(false)} aria-label={t("closePanel")}>
          <X className="size-4" />
        </Button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3 text-[13px]">
        <div>
          <button type="button" className="flex items-center gap-1 text-xs font-medium text-muted-foreground" onClick={() => setShowStory((v) => !v)}>
            {showStory ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />} {t("story")}
          </button>
          {showStory && <p className="mt-1 leading-relaxed text-muted-foreground">{rich(`missions.${m}.story`, { name: panel.profile.name })}</p>}
        </div>

        {!panel.roleOk && panel.mission.role && !panel.finished && (
          <div className="rounded-md border border-[var(--training)]/40 bg-[var(--training)]/10 p-2 text-xs" data-testid="training-role-warning">
            {t("roleWarning", { role: tRoles(panel.mission.role) })}
            {demoMode && (
              <Button size="sm" variant="outline" className="mt-2 h-7 w-full" disabled={pending} onClick={() => run(() => continueAsRoleAction())}>
                <UserRound /> {t("continueAs", { role: tRoles(panel.mission.role) })}
              </Button>
            )}
          </div>
        )}

        {current && (
          <section className="rounded-lg border border-[var(--training)]/50 p-3 shadow-sm" data-testid="training-current-step" data-step={current.key}>
            <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">{t("stepOf", { n: panel.steps.findIndex((s) => s.key === current.key) + 1, total: panel.steps.length })}</div>
            <h3 className="font-semibold leading-snug">{tc(`steps.${m}.${current.key}.title`)}</h3>
            <div className="mt-2 space-y-2">
              <div>
                <div className="text-xs font-medium">{t("why")}</div>
                <p className="leading-relaxed text-muted-foreground">{rich(`steps.${m}.${current.key}.why`, panel.values)}</p>
              </div>
              <div>
                <div className="text-xs font-medium">{t("todo")}</div>
                <p className="leading-relaxed">{rich(`steps.${m}.${current.key}.do`, panel.values)}</p>
              </div>
              {!current.canOpen && <p className="rounded bg-muted p-2 text-xs text-muted-foreground">{t("cannotOpen")}</p>}
              {current.colleague && (
                <p className="rounded bg-muted p-2 text-xs text-muted-foreground">
                  {t("colleagueJob", { role: tRoles(current.colleague.roleKey), name: current.colleague.name ?? tRoles(current.colleague.roleKey) })}
                </p>
              )}
            </div>

            {current.effects && (
              <div className="mt-3 rounded-md bg-muted/60 p-2">
                <div className="mb-1 text-xs font-semibold">{t("behindTheScenes")}</div>
                <Effects missionKey={m} stepKey={current.key} />
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5">
              {current.href && current.canOpen && !onPage && (
                <Button asChild size="sm" className="h-7">
                  <Link href={current.href} data-testid="training-go">
                    {t("takeMeThere")} <ArrowRight />
                  </Link>
                </Button>
              )}
              {current.targets.length > 0 && onPage && (
                <Button size="sm" variant="outline" className="h-7" onClick={() => !showMe(current.targets) && toast.info(t("notOnPage"))} data-testid="training-show-me">
                  <Crosshair /> {t("showMe")}
                </Button>
              )}
              {(current.kind === "ack" || (current.kind === "visit" && (!current.canOpen || current.visitPath === pathname))) && (
                <Button size="sm" className="h-7" disabled={pending} onClick={() => run(() => ackStepAction(m, current.key))} data-testid="training-next">
                  {t("next")} <ArrowRight />
                </Button>
              )}
              {current.colleague && (
                <Button size="sm" variant="secondary" className="h-7" disabled={pending} onClick={() => run(() => askColleagueAction(m, current.key))} data-testid="training-ask-colleague">
                  <UserRound /> {pending ? "…" : t("askColleague", { name: current.colleague.name ?? tRoles(current.colleague.roleKey) })}
                </Button>
              )}
            </div>
            {waitingForAction && <p className="mt-2 text-[11px] text-muted-foreground">{t("ticksItself")}</p>}
          </section>
        )}

        {panel.quiz && <Quiz missionKey={m} quiz={panel.quiz} onDone={refresh} />}

        {panel.finished && (
          <div className="space-y-2 rounded-lg border p-3" data-testid="training-finished">
            <p className="font-semibold">{t("missionDone")}</p>
            <div className="flex flex-wrap gap-1.5">
              {panel.next ? (
                <Button size="sm" className="h-7" disabled={pending} onClick={() => run(() => openMissionAction(panel.next!))} data-testid="training-next-mission">
                  {t("nextMission", { title: tc(`missions.${panel.next}.title`) })} <ArrowRight />
                </Button>
              ) : null}
              <Button asChild size="sm" variant="outline" className="h-7">
                <Link href="/training">{t("backToTraining")}</Link>
              </Button>
            </div>
          </div>
        )}

        <ol className="space-y-0.5" data-testid="training-steps">
          {panel.steps.map((s, i) => (
            <li key={s.key} data-status={s.status}>
              <div className="flex items-start gap-1.5">
                {s.status === "done" ? (
                  <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                ) : s.status === "current" ? (
                  <CircleDot className="mt-0.5 size-3.5 shrink-0 text-[var(--training)]" />
                ) : (
                  <Circle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/60" />
                )}
                <span className={cn("flex-1", s.status === "todo" && "text-muted-foreground", s.status === "current" && "font-medium")}>
                  {i + 1}. {tc(`steps.${m}.${s.key}.title`)}
                </span>
                {s.hasEffects && (
                  <button
                    type="button"
                    className="shrink-0 text-[11px] text-primary hover:underline"
                    onClick={() => setEffectsOf(effectsOf === s.key ? null : s.key)}
                    data-testid={`training-effects-${s.key}`}
                  >
                    {effectsOf === s.key ? t("hide") : t("behindTheScenesShort")}
                  </button>
                )}
              </div>
              {effectsOf === s.key && (
                <div className="ml-5 mt-1 rounded-md bg-muted/60 p-2">
                  <Effects missionKey={m} stepKey={s.key} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </div>

      <div className="flex items-center justify-between gap-2 border-t px-3 py-2 text-xs">
        <Link href="/training" className="text-muted-foreground hover:text-foreground">
          {t("allMissions")}
        </Link>
        <Link href="/training/glossary" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <BookOpen className="size-3.5" /> {t("glossary")}
        </Link>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
          disabled={pending}
          onClick={() => window.confirm(t("restartConfirm")) && run(() => restartMissionAction(m))}
        >
          <RotateCcw className="size-3.5" /> {t("restart")}
        </button>
      </div>
    </aside>
  );
}
