"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, RadioTower } from "lucide-react";
import { cn } from "@/lib/utils";

const HOME = "/sales/website";

/** The fake browser bar: the website's own address for the page shown, and the "simulated" tag. */
export function AddressBar({ domain, tag }: { domain: string; tag: string }) {
  const pathname = usePathname();
  const rest = pathname.startsWith(HOME) ? pathname.slice(HOME.length) : "";
  const path = rest === "" ? "/voitures-occasion" : rest === "/sell" ? "/vendre-ma-voiture" : `/voitures-occasion${rest}`;
  return (
    <div className="flex items-center gap-3 border-b bg-muted/70 px-3 py-2">
      <div className="flex shrink-0 gap-1.5" aria-hidden>
        <span className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span className="size-2.5 rounded-full bg-[#febc2e]" />
        <span className="size-2.5 rounded-full bg-[#28c840]" />
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground" data-testid="website-address">
        <Lock className="size-3 shrink-0" aria-hidden />
        <span className="truncate">
          <span className="text-foreground">www.{domain}</span>
          {path}
        </span>
      </div>
      <span className="hidden shrink-0 items-center gap-1 rounded-full border border-site/30 bg-site-soft px-2 py-0.5 text-[11px] font-medium text-site sm:inline-flex" data-testid="website-simulated">
        <RadioTower className="size-3" aria-hidden />
        {tag}
      </span>
    </div>
  );
}

/** The website's own menu, the current page underlined. */
export function SiteNav({ cars, sell }: { cars: string; sell: string }) {
  const pathname = usePathname();
  const onSell = pathname === `${HOME}/sell`;
  return (
    <nav className="flex items-center gap-1 text-sm">
      <Link href={HOME} className={cn("rounded-md px-3 py-1.5 font-medium hover:bg-site-soft", !onSell && "text-site")} data-testid="website-nav-cars">
        {cars}
      </Link>
      <Link href={`${HOME}/sell`} className={cn("rounded-md bg-site px-3 py-1.5 font-medium text-site-foreground hover:opacity-90", onSell && "ring-2 ring-site/30 ring-offset-1 ring-offset-background")} data-testid="website-nav-sell">
        {sell}
      </Link>
    </nav>
  );
}
