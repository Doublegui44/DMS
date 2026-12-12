import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CalendarDays, Fuel, Gauge, Leaf, MapPin, Palette, Phone, Receipt, Zap } from "lucide-react";
import { query } from "@/lib/session";
import { formatBp, formatMoney } from "@/lib/money";
import { formatKm } from "@/lib/format-locale";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getWebsiteCar } from "@/modules/sales";
import { CarBadges, CarCard, MarketChip } from "@/components/website/car-card";
import { CarPicture, CarStage } from "@/components/website/car-picture";
import { DmsLink } from "@/components/website/dms-link";
import { EnquiryBox } from "./enquiry-form";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("websiteCar");

/** A used car's advert on the group's website, live from the DMS (D-096). */
export default async function AdvertPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("website");
  const tf = await getTranslations("sales.fuels");
  const { car, finance, settings, similar, site, canOpenInDms } = await query((ctx) => getWebsiteCar(ctx, id), { resource: "sales.vo_stock", action: "view" });
  const money = (cents: number) => formatMoney(cents, { decimals: false });
  const title = `${car.make} ${car.model}`;
  const facts = [
    { icon: CalendarDays, label: t("advert.firstRegistration"), value: car.firstRegistration ? formatDate(car.firstRegistration) : "—" },
    { icon: Gauge, label: t("advert.mileage"), value: formatKm(car.mileage) },
    { icon: Fuel, label: t("advert.fuel"), value: tf(car.fuel) },
    { icon: Zap, label: t("advert.power"), value: car.powerHp ? t("advert.hp", { value: car.powerHp }) : "—" },
    { icon: Palette, label: t("advert.colour"), value: car.colour ?? "—" },
    { icon: Leaf, label: t("advert.co2"), value: car.co2 !== null ? t("advert.gkm", { value: car.co2 }) : "—" },
    { icon: Receipt, label: t("advert.vat"), value: car.vatRecoverable ? t("advert.vatRecoverable") : t("advert.vatMargin") },
    { icon: MapPin, label: t("advert.dealership"), value: site.city ?? site.name },
  ];
  const { position, diffBp, marketCents } = car.market;
  // The gauge spans ±20 % around the market price.
  const at = (bp: number) => Math.min(100, Math.max(0, 50 + bp / 40));
  return (
    <div className="@container space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label={t("advert.breadcrumb")}>
          <Link href="/sales/website" className="hover:text-foreground">
            {t("advert.breadcrumb")}
          </Link>
          <span aria-hidden>/</span>
          <Link href={`/sales/website?make=${encodeURIComponent(car.make)}`} className="hover:text-foreground">
            {car.make}
          </Link>
          <span aria-hidden>/</span>
          <span className="text-foreground">{car.model}</span>
        </nav>
        {canOpenInDms && (
          <DmsLink href={`/sales/vo-stock/${car.id}`} testId="website-open-in-dms">
            {t("advert.openInDms")}
          </DmsLink>
        )}
      </div>

      <div className="grid gap-6 @2xl:grid-cols-[minmax(0,1fr)_340px] @5xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <CarStage className="aspect-[16/9] rounded-2xl border">
            <CarPicture model={car.model} colour={car.colour} seed={car.id} label={title} className="absolute inset-x-[6%] bottom-[4%] top-[8%] h-[88%] w-[88%]" />
            <CarBadges car={car} className="absolute left-4 top-4" />
          </CarStage>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight" data-testid="website-car-title">
              {title}
            </h2>
            <p className="text-muted-foreground">{car.version}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("advert.reference", { reference: car.reference })}</p>
          </div>
          <section className="@container">
            <h3 className="mb-3 text-sm font-semibold">{t("advert.facts")}</h3>
            <dl className="grid grid-cols-2 gap-3 @lg:grid-cols-3 @2xl:grid-cols-4">
              {facts.map((f) => (
                <div key={f.label} className="rounded-xl border bg-card p-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <f.icon className="size-3.5" aria-hidden />
                    {f.label}
                  </dt>
                  <dd className="mt-1 text-sm font-medium break-words">{f.value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="space-y-3 rounded-xl border p-4" data-testid="website-market">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">{t("market.title")}</h3>
              <MarketChip position={position} />
            </div>
            <p className="text-sm text-muted-foreground">{t(`market.explain.${position}`, { diff: formatBp(Math.abs(diffBp), 0), market: money(marketCents) })}</p>
            <div className="relative pt-5">
              <div className="flex h-2 overflow-hidden rounded-full">
                <div className="bg-emerald-500/70" style={{ width: `${at(settings.marketGoodBp)}%` }} />
                <div className="bg-sky-500/60" style={{ width: `${at(settings.marketHighBp) - at(settings.marketGoodBp)}%` }} />
                <div className="flex-1 bg-amber-500/70" />
              </div>
              <div className="absolute top-0 -translate-x-1/2 text-center" style={{ left: `${at(diffBp)}%` }}>
                <div className="rounded bg-foreground px-1.5 text-[10px] font-medium tabular-nums text-background">{money(car.listPriceCents)}</div>
                <div className="mx-auto h-4 w-0.5 bg-foreground" />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
                <span>{t("market.GOOD")}</span>
                <span>{t("market.FAIR")}</span>
                <span>{t("market.HIGH")}</span>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">{t("market.source")}</p>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="space-y-3 rounded-2xl border bg-card p-5" data-testid="website-price-block">
            {car.priceDrop && (
              <div className="flex flex-wrap items-center gap-2">
                <s className="text-sm tabular-nums text-muted-foreground" data-testid="old-price">
                  {money(car.priceDrop.oldPriceCents)}
                </s>
                <span className="rounded-full bg-red-600/10 px-2 py-0.5 text-xs font-medium text-red-700 dark:text-red-400">
                  {t("advert.dropped", { amount: money(car.priceDrop.dropCents), date: formatDate(car.priceDrop.on) })}
                </span>
              </div>
            )}
            <p className="text-3xl font-semibold tabular-nums tracking-tight" data-testid="price">
              {money(car.listPriceCents)}
            </p>
            <p className="text-xs text-muted-foreground">{car.vatRecoverable ? t("advert.priceVatRecoverable") : t("advert.price")}</p>
            <div className="rounded-xl bg-site-soft p-3" data-testid="website-finance">
              <p className="text-sm">
                {t.rich("advert.financeLine", {
                  monthly: formatMoney(finance.monthlyCents),
                  months: finance.months,
                  b: (chunks) => <span className="text-lg font-semibold tabular-nums text-site">{chunks}</span>,
                })}
              </p>
              <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                {t("advert.financeText", {
                  price: formatMoney(car.listPriceCents),
                  deposit: formatMoney(finance.depositCents),
                  months: finance.months,
                  monthly: formatMoney(finance.monthlyCents),
                  apr: formatBp(finance.aprBp),
                  total: formatMoney(finance.totalPayableCents),
                  cost: formatMoney(finance.costCents),
                })}
              </p>
            </div>
          </div>

          <div className="space-y-1.5 rounded-2xl border bg-card p-5 text-sm">
            <p className="text-xs font-medium text-muted-foreground">{t("advert.availableAt")}</p>
            <p className="font-semibold">{site.name}</p>
            <p className="text-muted-foreground">
              {site.address}
              <br />
              {site.postalCode} {site.city}
            </p>
            {site.phone && (
              <p className="flex items-center gap-1.5 font-medium text-site">
                <Phone className="size-3.5" aria-hidden />
                {site.phone}
              </p>
            )}
          </div>

          <div className={cn("rounded-2xl border bg-card p-5")}>
            <EnquiryBox vehicleId={car.id} siteName={site.name} reserved={car.reserved} />
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section>
          <h3 className="mb-3 text-lg font-semibold tracking-tight">{t("advert.similar")}</h3>
          <div className="grid gap-4 @xl:grid-cols-2 @5xl:grid-cols-4" data-testid="website-similar">
            {similar.map((c) => (
              <CarCard key={c.id} car={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
