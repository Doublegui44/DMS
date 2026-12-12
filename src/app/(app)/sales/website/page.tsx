import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { query } from "@/lib/session";
import { formatMoney } from "@/lib/money";
import { formatKm } from "@/lib/format-locale";
import { cn } from "@/lib/utils";
import { getWebsiteListing, parseWebsiteFilters, WEBSITE_SORTS } from "@/modules/sales";
import { CarCard } from "@/components/website/car-card";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("website");

type SearchParams = Record<string, string | string[] | undefined>;

const PRICES = [10_000, 15_000, 20_000, 25_000, 30_000, 40_000];
const MILEAGES = [20_000, 50_000, 80_000, 120_000];

const selectClass = "h-9 w-full rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-site/30";

/** The website's search page: every used car on sale, live from the DMS (D-096). */
export default async function WebsitePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const filters = parseWebsiteFilters(sp);
  const t = await getTranslations("website");
  const tf = await getTranslations("sales.fuels");
  const data = await query((ctx) => getWebsiteListing(ctx, filters), { resource: "sales.vo_stock", action: "view" });
  const pageHref = (page: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v && k !== "page") q.set(k, v);
    if (page > 1) q.set("page", String(page));
    const s = q.toString();
    return s ? `/sales/website?${s}` : "/sales/website";
  };
  const field = (label: string, control: React.ReactNode) => (
    <label className="space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {control}
    </label>
  );
  return (
    <div className="@container space-y-6">
      <section className="@container rounded-2xl bg-site-soft p-5 sm:p-6">
        <h2 className="text-2xl font-semibold tracking-tight">{t("hero.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("hero.subtitle", { sites: data.sites.length })}</p>
        <form method="get" action="/sales/website" className="mt-4 grid grid-cols-2 gap-3 @xl:grid-cols-3 @4xl:grid-cols-6" data-testid="website-search">
          {field(t("search.site"),
            <select name="site" defaultValue={filters.site ?? ""} className={selectClass}>
              <option value="">{t("search.anySite")}</option>
              {data.sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>,
          )}
          {field(t("search.make"),
            <select name="make" defaultValue={filters.make ?? ""} className={selectClass} data-testid="website-make">
              <option value="">{t("search.anyMake")}</option>
              {data.makes.map((m) => <option key={m.value} value={m.value}>{`${m.value} (${m.count})`}</option>)}
            </select>,
          )}
          {field(t("search.fuel"),
            <select name="fuel" defaultValue={filters.fuel ?? ""} className={selectClass}>
              <option value="">{t("search.anyFuel")}</option>
              {data.fuels.map((f) => <option key={f.value} value={f.value}>{`${tf(f.value)} (${f.count})`}</option>)}
            </select>,
          )}
          {field(t("search.maxPrice"),
            <select name="maxPrice" defaultValue={filters.maxPriceCents ? String(filters.maxPriceCents / 100) : ""} className={selectClass}>
              <option value="">{t("search.any")}</option>
              {PRICES.map((p) => <option key={p} value={p}>{t("search.upTo", { value: formatMoney(p * 100, { decimals: false }) })}</option>)}
            </select>,
          )}
          {field(t("search.maxKm"),
            <select name="maxKm" defaultValue={filters.maxKm ? String(filters.maxKm) : ""} className={selectClass}>
              <option value="">{t("search.any")}</option>
              {MILEAGES.map((m) => <option key={m} value={m}>{t("search.upTo", { value: formatKm(m) })}</option>)}
            </select>,
          )}
          {field(t("search.sort"),
            <select name="sort" defaultValue={filters.sort} className={selectClass}>
              {WEBSITE_SORTS.map((s) => <option key={s} value={s}>{t(`search.sorts.${s}`)}</option>)}
            </select>,
          )}
          <div className="col-span-full flex items-center gap-3">
            <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-site px-4 text-sm font-medium text-site-foreground hover:opacity-90" data-testid="website-search-submit">
              <Search className="size-4" aria-hidden />
              {t("search.submit")}
            </button>
            <Link href="/sales/website" className="text-sm text-muted-foreground hover:text-foreground">
              {t("search.reset")}
            </Link>
          </div>
        </form>
      </section>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium" data-testid="website-count">{t("results", { count: data.total })}</p>
        {data.pages > 1 && <p className="text-xs text-muted-foreground">{t("page", { page: data.page, pages: data.pages })}</p>}
      </div>

      {data.cars.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t("noResults")}</p>
      ) : (
        <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3" data-testid="website-cars">
          {data.cars.map((car) => (
            <CarCard key={car.id} car={car} />
          ))}
        </div>
      )}

      {data.pages > 1 && (
        <nav className="flex items-center justify-center gap-2 text-sm" aria-label={t("page", { page: data.page, pages: data.pages })}>
          <PageLink href={pageHref(data.page - 1)} disabled={data.page <= 1}>
            <ChevronLeft className="size-4" aria-hidden /> {t("previous")}
          </PageLink>
          {Array.from({ length: data.pages }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={pageHref(p)} aria-current={p === data.page ? "page" : undefined} className={cn("grid size-8 place-items-center rounded-md tabular-nums", p === data.page ? "bg-site text-site-foreground" : "hover:bg-muted")}>
              {p}
            </Link>
          ))}
          <PageLink href={pageHref(data.page + 1)} disabled={data.page >= data.pages} testId="website-next">
            {t("next")} <ChevronRight className="size-4" aria-hidden />
          </PageLink>
        </nav>
      )}

      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-semibold tracking-tight">{t("sellBanner.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("sellBanner.text")}</p>
        </div>
        <Link href="/sales/website/sell" className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-site px-4 py-2 text-sm font-medium text-site-foreground hover:opacity-90" data-testid="website-sell-banner">
          {t("sellBanner.cta")} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>
    </div>
  );
}

function PageLink({ href, disabled, children, testId }: { href: string; disabled: boolean; children: React.ReactNode; testId?: string }) {
  if (disabled) return <span className="inline-flex items-center gap-1 px-2 text-muted-foreground/50">{children}</span>;
  return (
    <Link href={href} className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-muted" data-testid={testId}>
      {children}
    </Link>
  );
}
