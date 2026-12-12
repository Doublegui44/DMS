import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Check, ExternalLink, ShoppingCart, X } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatKm } from "@/lib/format-locale";
import type { getLeadWebEnquiries } from "@/modules/sales";
import { Section } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";

type Enquiry = Awaited<ReturnType<typeof getLeadWebEnquiries>>[number];

/** How the lead came from the website (D-096): each enquiry, the car asked about or the visitor's own car. */
export async function WebEnquiries({ enquiries }: { enquiries: Enquiry[] }) {
  const t = await getTranslations("sales.webEnquiry");
  const tw = await getTranslations("website");
  const tf = await getTranslations("sales.fuels");
  const money = (c: number | null) => formatMoney(c, { decimals: false });
  const consent = (on: boolean, label: string) => (
    <span className={on ? "inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400" : "inline-flex items-center gap-0.5 text-muted-foreground line-through"}>
      {on ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
      {label}
    </span>
  );
  return (
    <Section title={t("title")} testId="lead-web-enquiries">
      <ul className="divide-y">
        {enquiries.map((e) => (
          <li key={e.id} className="space-y-2.5 py-3 text-[13px] first:pt-0 last:pb-0" data-testid="lead-web-enquiry">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium tabular-nums">{e.number}</span>
              <StatusBadge status={e.kind} tone="teal" label={tw(`enquiry.kinds.${e.kind}`)} />
              {e.newCustomer && <StatusBadge status="NEW" tone="blue" label={t("newCustomer")} />}
              <span className="ml-auto text-xs text-muted-foreground">{formatDate(e.receivedOn)}</span>
            </div>
            <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">{t("contact")}</dt>
                <dd>
                  {e.firstName} {e.lastName} · {e.email}
                  {e.phone && <span className="whitespace-nowrap"> · {e.phone}</span>}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("consents")}</dt>
                <dd className="flex flex-wrap gap-x-3">
                  {consent(e.consentEmail, tw("enquiry.consentEmail"))}
                  {consent(e.consentSms, tw("enquiry.consentSms"))}
                  {consent(e.consentPhone, tw("enquiry.consentPhone"))}
                </dd>
              </div>
              {e.message && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">{t("message")}</dt>
                  <dd className="whitespace-pre-line border-l-2 pl-2 italic">{e.message}</dd>
                </div>
              )}
            </dl>
            {e.vehicle && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/50 px-3 py-2" data-testid="lead-web-car">
                <span>
                  <span className="font-medium">{`${e.vehicle.make} ${e.vehicle.model} ${e.vehicle.version}`}</span>
                  {e.vehicle.registration ? ` · ${e.vehicle.registration}` : ""}
                  {e.vehicle.listPriceCents ? ` · ${money(e.vehicle.listPriceCents)}` : ""}
                </span>
                <span className="flex items-center gap-3 text-xs">
                  {e.vehicle.stockType === "VO" && (
                    <Link href={`/sales/vo-stock/${e.vehicle.id}`} className="text-primary hover:underline">
                      {t("openVo")}
                    </Link>
                  )}
                  {e.vehicleOnline ? (
                    <Link href={`/sales/website/${e.vehicle.id}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                      {t("openAdvert")} <ExternalLink className="size-3" aria-hidden />
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">{t("offline")}</span>
                  )}
                </span>
              </div>
            )}
            {e.kind === "SELL_MY_CAR" && (
              <div className="space-y-2 rounded-md bg-muted/50 px-3 py-2" data-testid="lead-web-own-car">
                <p>
                  <span className="font-medium">{[e.carMake, e.carModel, e.carVersion].filter(Boolean).join(" ")}</span>
                  {" · "}
                  {[e.carFirstRegistration ? formatDate(e.carFirstRegistration) : null, e.carMileage !== null ? formatKm(e.carMileage) : null, e.carFuel ? tf(e.carFuel) : null, e.carRegistration]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    <span className="text-xs text-muted-foreground">{t("plan")} </span>
                    {e.plan ? tw(`sell.plans.${e.plan}`) : "—"}
                  </span>
                  <span data-testid="lead-web-estimate">
                    <span className="text-xs text-muted-foreground">{t("estimate")} </span>
                    <span className="font-medium tabular-nums">{money(e.estimateCents)}</span>
                    <span className="text-xs text-muted-foreground"> ({t("range", { low: money(e.estimateLowCents), high: money(e.estimateHighCents) })})</span>
                  </span>
                </p>
                {!e.ownVehicle && <p className="text-xs text-muted-foreground">{t("notRegistered")}</p>}
                {e.canBuyOwnVehicle && (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/sales/vo-stock/purchase?seller=${e.customerId}&vehicle=${e.ownVehicleId}`} data-testid="lead-buy-car">
                      <ShoppingCart /> {t("buy")}
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
