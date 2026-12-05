"use client";

import { useMessages, useTranslations } from "next-intl";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** A dealer term with its definition on hover or focus. */
export function Term({ k, children }: { k: string; children: React.ReactNode }) {
  const t = useTranslations("training.glossary");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="cursor-help underline decoration-dotted decoration-1 underline-offset-2" data-term={k}>
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-72 text-xs leading-relaxed">
        <span className="font-semibold">{t(`${k}.term`)}</span> — {t(`${k}.definition`)}
      </TooltipContent>
    </Tooltip>
  );
}

/** Training texts with glossary tags (`<pmp>PMP</pmp>`) and `<b>` rendered. */
export function useRich() {
  const t = useTranslations("training");
  // The glossary's keys are the tag names (client code cannot import the training module).
  const glossary = Object.keys((useMessages() as { training?: { glossary?: Record<string, unknown> } }).training?.glossary ?? {});
  const tags: Record<string, (chunks: React.ReactNode) => React.ReactNode> = Object.fromEntries(glossary.map((k) => [k, (chunks: React.ReactNode) => <Term k={k}>{chunks}</Term>]));
  tags.b = (chunks) => <strong className="font-semibold">{chunks}</strong>;
  return (key: string, values?: Record<string, string | number>) => t.rich(key, { ...values, ...tags });
}
