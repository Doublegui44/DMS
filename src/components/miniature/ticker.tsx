"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { activityLabel } from "@/lib/activity-label";
import { formatLocale } from "@/lib/format-locale";
import type { CastMember } from "@/modules/miniature";
import type { StepEffects } from "@/modules/training";
import { EffectsView } from "@/components/training/effects";
import { miniatureEffectsAction } from "@/app/(app)/miniature/actions";
import { cn } from "@/lib/utils";
import { hhmm, type Act } from "./engine";

/** The scenes acted so far, newest first, each with what its command wrote. */
export function Ticker({ acts, cast, live, className }: { acts: Act[]; cast: Map<string, CastMember>; live: boolean; className?: string }) {
  const t = useTranslations("miniature");
  const ta = useTranslations("activity");
  const [open, setOpen] = useState<string | null>(null);
  const [effects, setEffects] = useState<Record<string, StepEffects | null | undefined>>({});

  const toggle = (txId: string, id: string) => {
    if (open === id) return setOpen(null);
    setOpen(id);
    if (!(txId in effects)) {
      setEffects((e) => ({ ...e, [txId]: undefined }));
      miniatureEffectsAction(txId).then((data) => setEffects((e) => ({ ...e, [txId]: data })));
    }
  };

  return (
    <section className={cn("flex min-h-0 flex-col rounded-lg border bg-card", className)} data-testid="miniature-ticker">
      <div className="border-b px-3 py-2 text-sm font-medium">{t("ticker")}</div>
      {acts.length === 0 ? (
        <p className="p-3 text-xs text-muted-foreground">{live ? t("tickerEmptyLive") : t("tickerEmpty")}</p>
      ) : (
        <ol className="max-h-[32rem] min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain text-[13px] @5xl:max-h-none">
          {acts.map(({ t: at, scene }) => {
            const who = cast.get(scene.actor)?.name;
            const isOpen = open === scene.id;
            const time = live ? new Date(scene.at).toLocaleTimeString(formatLocale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : hhmm(at);
            return (
              <li key={scene.id} className="px-3 py-1.5" data-testid="miniature-scene" data-kind={scene.kind}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium">{scene.kind === "DAY_END" ? t("dayEnd") : activityLabel(ta, scene.code)}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{time}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                  {who && <span>{who}</span>}
                  {scene.number &&
                    (scene.link ? (
                      <Link href={scene.link.href} className="font-mono text-primary hover:underline">
                        {scene.number}
                      </Link>
                    ) : (
                      <span className="font-mono">{scene.number}</span>
                    ))}
                  {scene.amountCents ? <span className="tabular-nums">{formatMoney(scene.amountCents)}</span> : null}
                  {scene.effects.entries > 0 && <span>· {t("entriesCount", { n: scene.effects.entries })}</span>}
                </div>
                {scene.txId && (
                  <button type="button" onClick={() => toggle(scene.txId!, scene.id)} className="mt-0.5 inline-flex items-center gap-0.5 text-xs text-primary hover:underline" data-testid="miniature-behind">
                    {isOpen ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                    {t("behindTheScenes")}
                  </button>
                )}
                {isOpen && scene.txId && (
                  <div className="mt-1.5 rounded-md border bg-muted/40 p-2">
                    <EffectsView data={effects[scene.txId]} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** The scene being acted now, captioned on the model: what, who, which record. */
export function NowPlaying({ act, cast, live }: { act: Act; cast: Map<string, CastMember>; live: boolean }) {
  const t = useTranslations("miniature");
  const ta = useTranslations("activity");
  const { scene } = act;
  const who = cast.get(scene.actor)?.name;
  const time = live ? new Date(scene.at).toLocaleTimeString(formatLocale(), { hour: "2-digit", minute: "2-digit" }) : hhmm(act.t);
  const detail = [who, scene.number, scene.amountCents ? formatMoney(scene.amountCents) : null].filter(Boolean).join(" · ");
  return (
    <div
      key={scene.id}
      className="miniature-now pointer-events-none absolute bottom-3 left-3 max-w-[min(28rem,calc(100%-1.5rem))] rounded-md border bg-background px-3 py-2"
      data-testid="miniature-now"
      data-kind={scene.kind}
    >
      <div className="flex items-baseline gap-2 text-[13px]">
        <span className="truncate font-medium">{scene.kind === "DAY_END" ? t("dayEnd") : activityLabel(ta, scene.code)}</span>
        <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">{time}</span>
      </div>
      {detail && <div className="truncate text-xs text-muted-foreground tabular-nums">{detail}</div>}
    </div>
  );
}
