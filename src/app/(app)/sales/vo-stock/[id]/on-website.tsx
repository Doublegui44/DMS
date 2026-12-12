import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { getVehicleOnWebsite } from "@/modules/sales";
import { Section } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { MarketChip } from "@/components/website/car-card";

/** Is the car on the group's website, what its advert shows, and who asked about it (D-096). */
export async function OnWebsite({ vehicleId, data }: { vehicleId: string; data: Awaited<ReturnType<typeof getVehicleOnWebsite>> }) {
  const t = await getTranslations("sales.onWebsite");
  const tw = await getTranslations("website");
  const { car } = data;
  return (
    <Section
      title={t("title")}
      testId="vo-website"
      actions={
        data.online ? (
          <Link href={`/sales/website/${vehicleId}`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline" data-testid="vo-website-advert">
            {t("advert")} <ExternalLink className="size-3" aria-hidden />
          </Link>
        ) : undefined
      }
    >
      <div className="space-y-3 text-[13px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {data.online ? <StatusBadge status="ONLINE" tone="green" label={t("online")} /> : <StatusBadge status="OFFLINE" tone="gray" label={t("offline")} />}
          {car?.newArrival && <StatusBadge status="NEW" tone="teal" label={tw("badges.newArrival")} />}
          {car?.priceDrop && <StatusBadge status="DROP" tone="red" label={tw("badges.priceDrop")} />}
          {car?.reserved && <StatusBadge status="RESERVED" label={tw("badges.reserved")} />}
          {car && <MarketChip position={car.market.position} />}
        </div>
        {data.reason && <p className="text-xs text-muted-foreground">{t(`reasons.${data.reason}`)}</p>}
        {car && (
          <p className="text-xs text-muted-foreground">
            {t("summary", { monthly: formatMoney(car.monthlyCents, { decimals: false }), market: formatMoney(car.market.marketCents, { decimals: false }) })}
          </p>
        )}
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">{t("enquiries")}</p>
          {data.enquiries.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("noEnquiries")}</p>
          ) : (
            <ul className="divide-y" data-testid="vo-website-enquiries">
              {data.enquiries.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="min-w-0 truncate">
                    {e.firstName} {e.lastName} · {tw(`enquiry.kinds.${e.kind}`)}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs">
                    <span className="text-muted-foreground">{formatDate(e.receivedOn)}</span>
                    <Link href={`/sales/leads/${e.lead.id}`} className="font-medium text-primary hover:underline">
                      {e.lead.number}
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Section>
  );
}
