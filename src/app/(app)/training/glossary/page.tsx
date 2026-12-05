import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { query } from "@/lib/session";
import { pageTitle } from "@/lib/page-title";
import { GLOSSARY } from "@/modules/training";

export const generateMetadata = pageTitle("trainingGlossary");

/** Dealer vocabulary, as the training panel explains it on hover. */
export default async function GlossaryPage() {
  await query(async () => null, { resource: "training.course", action: "view" });
  const t = await getTranslations("trainingUi");
  const tg = await getTranslations("training.glossary");
  const terms = GLOSSARY.map((k) => ({ k, term: tg(`${k}.term`), definition: tg(`${k}.definition`) })).sort((a, b) => a.term.localeCompare(b.term));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("glossaryTitle")} subtitle={t("glossaryHint")} backHref="/training" />
      <dl className="divide-y rounded-lg border bg-card" data-testid="glossary">
        {terms.map((x) => (
          <div key={x.k} id={`term-${x.k}`} className="grid gap-1 px-4 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
            <dt className="text-sm font-semibold">{x.term}</dt>
            <dd className="text-sm leading-relaxed text-muted-foreground">{x.definition}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
