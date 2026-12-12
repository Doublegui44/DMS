import { getTranslations } from "next-intl/server";
import { query } from "@/lib/session";
import { getWebsiteFrame, websiteDomain } from "@/modules/sales";
import { PageHeader } from "@/components/shared/page-header";
import { SiteFrame } from "@/components/website/site-frame";

/** The group's used-car website, shown inside the DMS (mock, D-096). */
export default async function WebsiteLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("website");
  const frame = await query((ctx) => getWebsiteFrame(ctx), { resource: "sales.vo_stock", action: "view" });
  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <SiteFrame groupName={frame.groupName} domain={websiteDomain(frame.groupName)} sites={frame.sites}>
        {children}
      </SiteFrame>
    </div>
  );
}
