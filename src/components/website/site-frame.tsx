import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { MapPin, Phone } from "lucide-react";
import { AddressBar, SiteNav } from "./site-chrome";

/** The group's website inside the DMS (mock, D-096): a browser window, the site's header and its dealerships. */
export async function SiteFrame({
  groupName,
  domain,
  sites,
  children,
}: {
  groupName: string;
  domain: string;
  sites: { id: string; name: string; address: string | null; postalCode: string | null; city: string | null; phone: string | null }[];
  children: React.ReactNode;
}) {
  const t = await getTranslations("website");
  return (
    <div className="website overflow-hidden rounded-xl border bg-background shadow-sm" data-testid="website-frame">
      <AddressBar domain={domain} tag={t("simulated")} />
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <Link href="/sales/website" className="flex items-center gap-2.5">
            <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
              <rect width="32" height="32" rx="8" className="fill-site" />
              <path d="M7 13.5q4.5-5 9 0t9 0M7 20.5q4.5-5 9 0t9 0" className="stroke-site-foreground" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            </svg>
            <span className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-tight">{groupName}</span>
              <span className="block text-xs text-muted-foreground">{t("tagline")}</span>
            </span>
          </Link>
          <SiteNav cars={t("nav.cars")} sell={t("nav.sell")} />
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-6">{children}</div>
      <footer className="border-t bg-muted/40">
        <div className="mx-auto max-w-6xl px-5 py-5">
          <h2 className="mb-3 text-sm font-semibold">{t("nav.dealerships")}</h2>
          <ul className="grid gap-4 text-xs sm:grid-cols-3">
            {sites.map((s) => (
              <li key={s.id} className="space-y-1">
                <p className="text-[13px] font-medium">{s.name}</p>
                <p className="flex gap-1.5 text-muted-foreground">
                  <MapPin className="mt-px size-3.5 shrink-0" aria-hidden />
                  <span>
                    {s.address}
                    <br />
                    {s.postalCode} {s.city}
                  </span>
                </p>
                {s.phone && (
                  <p className="flex items-center gap-1.5 text-muted-foreground">
                    <Phone className="size-3.5 shrink-0" aria-hidden />
                    {s.phone}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[11px] text-muted-foreground">{t("footer", { group: groupName })}</p>
        </div>
      </footer>
    </div>
  );
}
