"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { formatMoney } from "@/lib/money";
import { activityLabel } from "@/lib/activity-label";
import type { StepEffects } from "@/modules/training";
import { effectsAction } from "@/app/(app)/training/actions";

/** Behind the scenes of one step: what that single action wrote, in the same transaction (D-090). */
export function Effects({ missionKey, stepKey }: { missionKey: string; stepKey: string }) {
  const [data, setData] = useState<StepEffects | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    effectsAction(missionKey, stepKey).then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [missionKey, stepKey]);

  return <EffectsView data={data} />;
}

/** What one command wrote, once loaded: `undefined` while loading, `null` when there is nothing. */
export function EffectsView({ data }: { data: StepEffects | null | undefined }) {
  const t = useTranslations("trainingUi");
  const ta = useTranslations("activity");
  if (data === undefined) return <p className="text-xs text-muted-foreground">…</p>;
  if (!data) return <p className="text-xs text-muted-foreground">{t("noEffects")}</p>;

  return (
    <div className="space-y-3 text-xs" data-testid="training-effects">
      <div>
        <div className="mb-1 font-medium">{t("effectsActivity")}</div>
        <ul className="space-y-0.5">
          {data.activity.map((a) => (
            <li key={a.id} className="flex gap-1.5">
              <span className={a.kind === "event" ? "text-primary" : "text-muted-foreground"}>{a.kind === "event" ? "●" : "○"}</span>
              <span>
                {activityLabel(ta, a.code)}
                {a.userName && <span className="text-muted-foreground"> · {a.userName}</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-0.5 text-muted-foreground">{t("effectsLegend")}</p>
      </div>

      {data.vehicleMoves.length > 0 && (
        <div>
          <div className="mb-1 font-medium">{t("effectsVehicleStock")}</div>
          <ul className="space-y-0.5">
            {data.vehicleMoves.map((m) => (
              <li key={m.id} className="flex justify-between gap-2">
                <span className="truncate">
                  {t(`movements.${m.movement}`)} · {m.label}
                </span>
                <span className="tabular-nums">{formatMoney(m.amountCents)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.partMoves.length > 0 && (
        <div>
          <div className="mb-1 font-medium">{t("effectsPartsStock")}</div>
          <ul className="space-y-0.5">
            {data.partMoves.map((m) => (
              <li key={m.id} className="flex justify-between gap-2">
                <span className="truncate">
                  {m.partNumber} · {m.description} · {m.qty}
                </span>
                <span className="tabular-nums">{formatMoney(m.valueCents)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-0.5 text-muted-foreground">{t("pmpNote")}</p>
        </div>
      )}

      {data.entries.map((e) => (
        <div key={e.id} data-testid="training-entry">
          <div className="mb-1 font-medium">
            {t("effectsEntry", { number: e.number, journal: e.journalCode })}
            <span className="block font-normal text-muted-foreground">{e.label}</span>
          </div>
          <table className="w-full tabular-nums">
            <thead className="text-muted-foreground">
              <tr>
                <th className="text-left font-normal">{t("account")}</th>
                <th className="text-right font-normal">{t("debit")}</th>
                <th className="text-right font-normal">{t("credit")}</th>
              </tr>
            </thead>
            <tbody>
              {e.lines.map((l, i) => (
                <tr key={i} className="border-t border-border/60 align-top">
                  <td className="py-0.5 pr-1">
                    <span className="font-mono">{l.accountCode}</span> <span className="text-muted-foreground">{l.accountLabel}</span>
                  </td>
                  <td className="py-0.5 text-right">{l.debitCents ? formatMoney(l.debitCents) : ""}</td>
                  <td className="py-0.5 text-right">{l.creditCents ? formatMoney(l.creditCents) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {data.entries.length === 0 && <p className="text-muted-foreground">{t("noEntry")}</p>}
    </div>
  );
}
