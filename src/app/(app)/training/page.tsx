import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { BookOpen, Check, Clock, GraduationCap } from "lucide-react";
import { PageHeader, Section } from "@/components/shared/page-header";
import { SpecForm } from "@/components/shared/spec-form";
import { ActionButton } from "@/components/shared/action-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { getRequestContext, query } from "@/lib/session";
import { pageTitle } from "@/lib/page-title";
import { ROLE_KEYS } from "@/modules/admin";
import { getTrainingHome, TRAINEE_COOKIE, type MissionSummary } from "@/modules/training";
import { createProfileAction, focusMissionAction, leaveTrainingAction, restartMissionAction, startMissionAction } from "./actions";

export const generateMetadata = pageTitle("training");

export default async function TrainingPage() {
  const { sites, siteId } = await getRequestContext();
  const traineeId = (await cookies()).get(TRAINEE_COOKIE)?.value ?? null;
  const home = await query((ctx) => getTrainingHome(ctx, traineeId), { resource: "training.course", action: "view" });
  const t = await getTranslations("trainingUi");
  const tc = await getTranslations("training");
  const tRoles = await getTranslations("roles");

  if (!home.profile) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <PageHeader title={t("title")} subtitle={t("subtitle")} />
        <Section title={t("howTitle")}>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
            <li>{t("how1")}</li>
            <li>{t("how2")}</li>
            <li>{t("how3")}</li>
            <li>{t("how4")}</li>
          </ol>
        </Section>
        <Section title={t("profileTitle")}>
          <SpecForm
            action={createProfileAction}
            submitLabel={t("startTraining")}
            fields={[
              { name: "name", label: t("firstName"), testId: "training-name" },
              {
                name: "roleKey",
                label: t("job"),
                type: "select",
                empty: t("chooseJob"),
                options: ROLE_KEYS.filter((k) => k !== "ADMIN").map((k) => ({ value: k, label: tRoles(k) })),
                testId: "training-role",
              },
              { name: "siteId", label: t("site"), type: "select", options: sites.map((s) => ({ value: s.id, label: s.name })), defaultValue: siteId ?? undefined, testId: "training-site" },
            ]}
          />
        </Section>
      </div>
    );
  }

  const profile = home.profile;
  const siteName = sites.find((s) => s.id === profile.siteId)?.name ?? "";
  const ordered = [...home.tracks].sort((a, b) => Number(home.recommended.includes(b.key)) - Number(home.recommended.includes(a.key)));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader
        title={t("welcome", { name: profile.name })}
        subtitle={t("joining", { role: tRoles.has(profile.roleKey) ? tRoles(profile.roleKey) : profile.roleKey, site: siteName })}
        actions={
          <>
            <Button asChild size="sm" variant="outline">
              <Link href="/training/glossary">
                <BookOpen /> {t("glossary")}
              </Link>
            </Button>
            <ActionButton action={leaveTrainingAction} label={t("notYou")} variant="ghost" confirm={t("notYouConfirm")} />
          </>
        }
      />
      <p className="text-sm text-muted-foreground">{t("homeHint")}</p>

      {ordered.map((track) => {
        const recommended = home.recommended.includes(track.key);
        const doneCount = track.missions.filter((m) => m.status === "done").length;
        return (
          <Section
            key={track.key}
            title={
              <span className="flex items-center gap-2">
                <GraduationCap className="size-4 text-[var(--training)]" />
                {tc(`tracks.${track.key}.title`)}
                {recommended && <StatusBadge status="RECOMMENDED" label={t("recommended")} tone="violet" />}
                <span className="font-normal text-muted-foreground">
                  · {doneCount}/{track.missions.length}
                </span>
              </span>
            }
          >
            <p className="mb-3 text-sm text-muted-foreground">{tc(`tracks.${track.key}.summary`)}</p>
            <ol className="divide-y" data-testid={`training-track-${track.key}`}>
              {track.missions.map((m, i) => (
                <MissionRow key={m.key} m={m} index={i} isNext={track.next === m.key} locked={!!m.inheritsFrom && track.missions.find((x) => x.key === m.inheritsFrom)?.status !== "done"} />
              ))}
            </ol>
          </Section>
        );
      })}
    </div>
  );

  function MissionRow({ m, index, isNext, locked }: { m: MissionSummary; index: number; isNext: boolean; locked: boolean }) {
    return (
      <li className="flex flex-wrap items-center gap-3 py-2.5" data-testid={`training-mission-${m.key}`} data-status={m.status}>
        <div className="grid size-6 shrink-0 place-items-center rounded-full border text-xs tabular-nums">{m.status === "done" ? <Check className="size-3.5 text-emerald-600" /> : index + 1}</div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium">{tc(`missions.${m.key}.title`)}</div>
          <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" /> {t("minutes", { n: m.minutes })}
            </span>
            {m.role && <span>{t("asRole", { role: tRoles(m.role) })}</span>}
            <span>{t("stepsCount", { n: m.stepCount })}</span>
            {m.status === "active" && <span>{t("progress", { done: m.stepsDone, total: m.stepCount })}</span>}
            {m.quiz && <span>{t("quizScore", { correct: m.quiz.correct, total: m.quiz.total })}</span>}
            {locked && <span>{t("afterPrevious")}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {m.status === "new" && !locked && (
            <ActionButton action={startMissionAction.bind(null, m.key)} label={t("start")} variant={isNext ? "default" : "outline"} testId={`training-start-${m.key}`} />
          )}
          {m.status !== "new" && <ActionButton action={focusMissionAction.bind(null, m.key)} label={m.status === "done" ? t("review") : t("continue")} variant={m.status === "active" ? "default" : "outline"} testId={`training-continue-${m.key}`} />}
          {m.status !== "new" && <ActionButton action={restartMissionAction.bind(null, m.key)} label={t("restart")} variant="ghost" confirm={t("restartConfirm")} />}
        </div>
      </li>
    );
  }
}
