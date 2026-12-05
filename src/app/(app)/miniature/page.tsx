import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Miniature } from "@/components/miniature/miniature";
import { query } from "@/lib/session";
import { pageTitle } from "@/lib/page-title";
import { getMiniatureHome } from "@/modules/miniature";

export const generateMetadata = pageTitle("miniature");

export default async function MiniaturePage() {
  const t = await getTranslations("miniature");
  const home = await query((ctx) => getMiniatureHome(ctx), { resource: "dashboard", action: "view" });
  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {/* Switching site remounts the model with the new site's staff and cars. */}
      <Miniature key={home.site?.id ?? "none"} home={home} />
    </div>
  );
}
