import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SearchX } from "lucide-react";

/** Shown inside the app shell when a page calls notFound(), or a query finds no such record (`query()`). */
export default async function NotFound() {
  const t = await getTranslations();
  return (
    <div className="grid place-items-center rounded-lg border border-dashed bg-card px-6 py-16 text-center" data-testid="not-found">
      <SearchX className="mb-3 size-8 text-muted-foreground" />
      <p className="text-sm font-medium">{t("errors.notFoundPage")}</p>
      <Link href="/dashboard" className="mt-2 text-sm text-primary hover:underline">
        {t("nav.dashboard")}
      </Link>
    </div>
  );
}
