import { getTranslations } from "next-intl/server";
import { BadgeCheck, Clock, HandCoins } from "lucide-react";
import { query } from "@/lib/session";
import { getSellFormData } from "@/modules/sales";
import { SellForm } from "./sell-form";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("sellYourCar");

/** "Sell your car": the market feed's estimate (D-083), then a request that becomes a lead (D-096). */
export default async function SellYourCarPage() {
  const t = await getTranslations("website.sell");
  const data = await query((ctx) => getSellFormData(ctx), { resource: "sales.vo_stock", action: "view" });
  const promises = [
    { icon: Clock, text: t("promise1") },
    { icon: BadgeCheck, text: t("promise2") },
    { icon: HandCoins, text: t("promise3") },
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{t("title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-3">
          {promises.map((p) => (
            <li key={p.text} className="flex items-center gap-2 rounded-lg bg-site-soft px-3 py-2 text-xs font-medium">
              <p.icon className="size-4 shrink-0 text-site" aria-hidden />
              {p.text}
            </li>
          ))}
        </ul>
      </div>
      <SellForm sites={data.sites} makes={data.makes} models={data.models} />
    </div>
  );
}
