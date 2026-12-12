import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { MapPin, TrendingDown } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { formatKm } from "@/lib/format-locale";
import { cn } from "@/lib/utils";
import type { MarketPosition, WebsiteCar } from "@/modules/sales";
import { StatusBadge, type Tone } from "@/components/shared/status-badge";
import { CarPicture, CarStage } from "./car-picture";

const MARKET_TONES: Record<MarketPosition, Tone> = { GOOD: "green", FAIR: "blue", HIGH: "amber" };

/** Where the price sits against the market (D-083 feed): good, fair or above market. */
export async function MarketChip({ position, className }: { position: MarketPosition; className?: string }) {
  const t = await getTranslations("website.market");
  return <StatusBadge status={position} tone={MARKET_TONES[position]} label={t(position)} className={className} />;
}

/** The badges over a car's picture: new arrival, price drop, reserved. */
export async function CarBadges({ car, className }: { car: WebsiteCar; className?: string }) {
  const t = await getTranslations("website.badges");
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {car.reserved && <span className="rounded-full bg-zinc-900/85 px-2 py-0.5 text-[11px] font-medium text-white dark:bg-zinc-100/90 dark:text-zinc-900" data-testid="badge-reserved">{t("reserved")}</span>}
      {car.newArrival && <span className="rounded-full bg-site px-2 py-0.5 text-[11px] font-medium text-site-foreground" data-testid="badge-new">{t("newArrival")}</span>}
      {car.priceDrop && (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-medium text-white" data-testid="badge-price-drop">
          <TrendingDown className="size-3" aria-hidden />
          {t("priceDrop")}
        </span>
      )}
    </div>
  );
}

export async function CarCard({ car }: { car: WebsiteCar }) {
  const t = await getTranslations("website");
  const tf = await getTranslations("sales.fuels");
  const title = `${car.make} ${car.model}`;
  return (
    <Link
      href={`/sales/website/${car.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card transition hover:border-site/40 hover:shadow-md"
      data-testid="website-car"
      data-car={car.id}
    >
      <CarStage className="aspect-[16/9]">
        <CarPicture model={car.model} colour={car.colour} seed={car.id} label={title} className="absolute inset-x-3 bottom-1 top-3 h-[calc(100%-1rem)] w-[calc(100%-1.5rem)] transition-transform duration-300 group-hover:scale-[1.03]" />
        <CarBadges car={car} className="absolute left-2.5 top-2.5" />
      </CarStage>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="min-w-0">
          <h3 className="truncate font-semibold tracking-tight group-hover:text-site">{title}</h3>
          <p className="truncate text-xs text-muted-foreground">{car.version}</p>
        </div>
        <p className="text-xs text-muted-foreground">
          {[car.firstRegistration?.getUTCFullYear(), formatKm(car.mileage), tf(car.fuel)].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div className="min-w-0">
            {car.priceDrop && <s className="block text-xs tabular-nums text-muted-foreground" data-testid="old-price">{formatMoney(car.priceDrop.oldPriceCents, { decimals: false })}</s>}
            <p className="text-xl font-semibold tabular-nums tracking-tight" data-testid="price">{formatMoney(car.listPriceCents, { decimals: false })}</p>
            <p className="text-xs text-muted-foreground">{t("perMonth", { amount: formatMoney(car.monthlyCents, { decimals: false }) })}</p>
          </div>
          <MarketChip position={car.market.position} className="shrink-0" />
        </div>
        <p className="flex items-center gap-1 border-t pt-2 text-xs text-muted-foreground">
          <MapPin className="size-3.5" aria-hidden />
          {car.site.name}
        </p>
      </div>
    </Link>
  );
}
