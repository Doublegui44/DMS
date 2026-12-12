"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { DmsLink } from "./dms-link";

/** Inputs of the website's forms: consumer-sized, in the website's colour. */
export const siteInput =
  "h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:border-site focus-visible:ring-3 focus-visible:ring-site/25 aria-invalid:border-destructive";

export function SiteField({ label, name, error, hint, className, children }: { label: string; name: string; error?: string[]; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1", className)}>
      <label htmlFor={name} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
      {error?.length ? <p className="text-xs text-destructive">{error[0]}</p> : hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function SiteButton({ pending, children, testId, type = "submit", onClick, className }: { pending?: boolean; children: React.ReactNode; testId?: string; type?: "submit" | "button"; onClick?: () => void; className?: string }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={pending}
      className={cn("inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-site px-5 text-sm font-medium text-site-foreground transition hover:opacity-90 disabled:opacity-60", className)}
      data-testid={testId}
    >
      {children}
    </button>
  );
}

/** Marketing consents: unticked by default, kept on the enquiry (and on the customer the enquiry creates). */
export function ConsentBoxes() {
  const t = useTranslations("website.enquiry");
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-medium text-muted-foreground">{t("consents")}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {(["consentEmail", "consentSms", "consentPhone"] as const).map((k) => (
          <label key={k} className="inline-flex items-center gap-1.5 text-sm">
            <input type="checkbox" name={k} className="size-4 accent-site" data-testid={k} />
            {t(k)}
          </label>
        ))}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{t("privacy")}</p>
    </fieldset>
  );
}

export interface EnquiryConfirmation {
  number: string;
  firstName: string;
  salesperson: string | null;
  leadId: string;
  leadNumber: string;
  canOpenLead: boolean;
}

/** What the visitor sees once the enquiry is in the CRM, and, for DMS users allowed to, the way to its lead. */
export function Confirmation({ data, siteName, onAgain }: { data: EnquiryConfirmation; siteName: string; onAgain?: () => void }) {
  const t = useTranslations("website.enquiry");
  const ref = useRef<HTMLDivElement>(null);
  // The long form it replaces is gone: bring the visitor to the answer.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  return (
    <div ref={ref} role="status" className="scroll-mt-20 space-y-3 rounded-xl border border-site/30 bg-site-soft p-5" data-testid="website-confirmation">
      <CheckCircle2 className="size-8 text-site" aria-hidden />
      <h3 className="text-lg font-semibold tracking-tight">{t("thanks", { name: data.firstName })}</h3>
      <p className="text-sm">
        {t.rich("received", {
          number: data.number,
          site: siteName,
          b: (chunks) => (
            <strong className="tabular-nums" data-testid="website-enquiry-number">
              {chunks}
            </strong>
          ),
        })}
      </p>
      <p className="text-sm text-muted-foreground">{data.salesperson ? t("contact", { name: data.salesperson }) : t("contactTeam")}</p>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        {data.canOpenLead && (
          <DmsLink href={`/sales/leads/${data.leadId}`} testId="website-open-lead">
            {t("openLead", { number: data.leadNumber })}
          </DmsLink>
        )}
        {onAgain && (
          <button type="button" onClick={onAgain} className="text-sm font-medium text-site underline-offset-4 hover:underline">
            {t("another")}
          </button>
        )}
      </div>
    </div>
  );
}
