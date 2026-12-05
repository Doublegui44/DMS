import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { GraduationCap } from "lucide-react";
import { getRequestContext, query } from "@/lib/session";
import { formatBp, formatMoney } from "@/lib/money";
import { getCoreDashboard } from "@/modules/core";
import { getSalesDashboard } from "@/modules/sales";
import { getPartsDashboard } from "@/modules/parts";
import { getWorkshopDashboard } from "@/modules/workshop";
import { getRoleDashboard } from "@/modules/reports";
import { hasTrainingProfile, TRAINEE_COOKIE } from "@/modules/training";
import { RoleWidgets } from "./role-widgets";
import { PageHeader, Section } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("dashboard");

function Kpi({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: "warn" }) {
  return (
    <div className="rounded-lg border bg-card px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${tone === "warn" ? "text-amber-700 dark:text-amber-400" : ""}`}>
        {value}
      </div>
      {sub && <div className="text-xs tabular-nums text-muted-foreground">{sub}</div>}
    </div>
  );
}

export default async function DashboardPage() {
  const t = await getTranslations("dashboard");
  const tRole = await getTranslations("roles");
  const tu = await getTranslations("ui");
  const { actor } = await getRequestContext();
  const firstName = actor.name.split(" ")[0];
  const showStock = actor.permissions.has("vehicle:view");
  const d = await query((ctx) => getCoreDashboard(ctx), { resource: "dashboard", action: "view" });
  const sales = actor.permissions.has("sales.order:view") ? await query((ctx) => getSalesDashboard(ctx)) : null;
  const parts = actor.permissions.has("parts.stock:view") ? await query((ctx) => getPartsDashboard(ctx)) : null;
  const workshop = actor.permissions.has("workshop.repair_order:view") ? await query((ctx) => getWorkshopDashboard(ctx)) : null;
  const role = await query((ctx) => getRoleDashboard(ctx));
  // New here and not training yet (no profile, or one a reset deleted): point to the missions (D-089).
  const traineeId = (await cookies()).get(TRAINEE_COOKIE)?.value;
  const offerTraining = actor.permissions.has("training.course:view") && !(await query((ctx) => hasTrainingProfile(ctx, traineeId)));

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("welcome", { name: firstName })}
        badges={actor.roleKeys.map((k) => (
          <StatusBadge key={k} status={k} tone="indigo" label={tRole.has(k) ? tRole(k) : k} />
        ))}
        subtitle={t("subtitle")}
      />
      {offerTraining && (
        <Link href="/training" className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 hover:bg-primary/10" data-testid="training-card">
          <GraduationCap className="size-5 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block text-sm font-medium">{t("trainingTitle")}</span>
            <span className="block text-xs text-muted-foreground">{t("trainingText")}</span>
          </span>
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label={t("customers")} value={d.customers} />
        {showStock && (
          <>
            <Kpi label={t("vnStock")} value={d.vnCount} sub={formatMoney(d.vnValueCents, { decimals: false })} />
            <Kpi label={t("inTransit")} value={d.pipelineVn} />
            <Kpi label={t("voStock")} value={d.voCount} sub={formatMoney(d.voValueCents, { decimals: false })} />
            <Kpi label={t("agedStock")} value={d.agedVo} tone={d.agedVo > 0 ? "warn" : undefined} />
          </>
        )}
      </div>
      <RoleWidgets d={role} />
      {sales && (
        <Section title={t("salesTitle")}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="sales-kpis">
            <Kpi label={t("openLeads")} value={sales.openLeads} />
            <Kpi label={t("quotesSent")} value={sales.sentQuotes} />
            <Kpi label={t("pendingApprovals")} value={sales.pendingApprovals} tone={sales.pendingApprovals > 0 ? "warn" : undefined} />
            <Kpi label={t("backlog")} value={sales.backlog} />
            <Kpi label={t("ordersMtd")} value={sales.ordersMtd} sub={formatMoney(sales.ordersMtdCents, { decimals: false })} />
            <Kpi label={t("frontEndMtd")} value={formatMoney(sales.frontEndMtdCents, { decimals: false })} />
            <Kpi label={t("backEndMtd")} value={formatMoney(sales.backEndMtdCents, { decimals: false })} />
            <Kpi label={t("deliveredMtd")} value={sales.deliveredMtd} />
          </div>
        </Section>
      )}
      {workshop && (
        <Section title={t("workshopTitle")}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="workshop-kpis">
            <Kpi label={t("workshopOpen")} value={workshop.openRos} />
            <Kpi label={t("workshopReady")} value={workshop.readyRos} tone={workshop.readyRos > 0 ? "warn" : undefined} />
            <Kpi label={t("workshopApprovals")} value={workshop.pendingApprovals} tone={workshop.pendingApprovals > 0 ? "warn" : undefined} />
            <Kpi label={t("workshopAppointments")} value={workshop.appointmentsToday} />
            <Kpi label={t("workshopInvoicedMtd")} value={workshop.invoicedMtd} sub={formatMoney(workshop.revenueMtdCents, { decimals: false })} />
            <Kpi label={t("workshopEfficiency")} value={formatBp(workshop.efficiencyMtdBp, 1)} />
            <Kpi label={t("workshopClaims")} value={workshop.openClaims} sub={formatMoney(workshop.openClaimsCents, { decimals: false })} />
          </div>
        </Section>
      )}
      {parts && (
        <Section title={t("partsTitle")}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="parts-kpis">
            <Kpi label={t("partsStock")} value={formatMoney(parts.stockValueCents, { decimals: false })} />
            <Kpi label={t("partsBelowMin")} value={parts.belowMin} tone={parts.belowMin > 0 ? "warn" : undefined} />
            <Kpi label={t("partsOpenOrders")} value={parts.openOrders} />
            <Kpi label={t("partsVariance")} value={parts.invoicesInVariance} tone={parts.invoicesInVariance > 0 ? "warn" : undefined} />
            <Kpi label={t("partsDue")} value={parts.dueInvoices} sub={formatMoney(parts.dueInvoicesCents, { decimals: false })} />
            <Kpi label={t("partsCounterMtd")} value={parts.counterSalesMtd} sub={formatMoney(parts.counterRevenueMtdCents, { decimals: false })} />
            <Kpi label={t("partsMarginMtd")} value={formatBp(parts.counterMarginMtd.marginBp, 1)} sub={formatMoney(parts.counterMarginMtd.marginCents, { decimals: false })} />
            <Kpi label={t("partsObsolete")} value={parts.obsoleteItems} sub={formatMoney(parts.obsoleteValueCents, { decimals: false })} />
          </div>
        </Section>
      )}
      {showStock && (
        <Section title={t("bySite")}>
          <table className="w-full text-[13px]">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="py-1.5 text-left font-medium">{t("site")}</th>
                <th className="py-1.5 text-right font-medium">VN</th>
                <th className="py-1.5 text-right font-medium">{tu("vnValue")}</th>
                <th className="py-1.5 text-right font-medium">VO</th>
                <th className="py-1.5 text-right font-medium">{tu("voValue")}</th>
                <th className="py-1.5 text-right font-medium">{t("stockValue")}</th>
              </tr>
            </thead>
            <tbody className="divide-y tabular-nums">
              {d.bySite.map((s) => (
                <tr key={s.code}>
                  <td className="py-1.5">
                    <span className="mr-2 font-mono text-xs text-muted-foreground">{s.code}</span>
                    {s.site}
                  </td>
                  <td className="py-1.5 text-right">{s.vn}</td>
                  <td className="py-1.5 text-right">{formatMoney(s.vnValueCents, { decimals: false })}</td>
                  <td className="py-1.5 text-right">{s.vo}</td>
                  <td className="py-1.5 text-right">{formatMoney(s.voValueCents, { decimals: false })}</td>
                  <td className="py-1.5 text-right font-medium">{formatMoney(s.vnValueCents + s.voValueCents, { decimals: false })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
    </div>
  );
}
