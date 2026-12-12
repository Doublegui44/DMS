"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { notifyChanged } from "@/lib/client-events";
import type { WebEnquiryKind } from "@/modules/sales";
import { Confirmation, ConsentBoxes, SiteButton, SiteField, siteInput } from "@/components/website/form-parts";
import { sendEnquiryAction } from "../actions";

const KINDS = ["INFORMATION", "TEST_DRIVE", "CALLBACK"] as const satisfies readonly WebEnquiryKind[];

/** The advert's contact form: one more request sends a fresh form. */
export function EnquiryBox(props: { vehicleId: string; siteName: string; reserved: boolean }) {
  const [round, setRound] = useState(0);
  return <EnquiryForm key={round} {...props} onAgain={() => setRound((r) => r + 1)} />;
}

function EnquiryForm({ vehicleId, siteName, reserved, onAgain }: { vehicleId: string; siteName: string; reserved: boolean; onAgain: () => void }) {
  const t = useTranslations("website.enquiry");
  const [state, action, pending] = useActionState(sendEnquiryAction.bind(null, vehicleId), null);
  const [kind, setKind] = useState<(typeof KINDS)[number]>("INFORMATION");
  useEffect(() => {
    if (state?.ok) notifyChanged();
  }, [state]);

  if (state?.ok) return <Confirmation data={state.data} siteName={siteName} onAgain={onAgain} />;
  const errors = state && !state.ok ? (state.error.fieldErrors ?? {}) : {};
  const needsPhone = kind !== "INFORMATION";
  return (
    <form
      noValidate
      className="space-y-4"
      data-testid="website-enquiry"
      // Submitted by hand, so React does not reset what the visitor typed when the form comes back with errors.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <h3 className="font-semibold tracking-tight">{t("title")}</h3>
      {reserved && <p className="rounded-lg bg-muted p-2.5 text-xs text-muted-foreground">{t("reservedNote")}</p>}
      {state && !state.ok && !Object.keys(errors).length && (
        <p className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive" role="alert" data-testid="website-enquiry-error">
          {state.error.message}
        </p>
      )}
      <fieldset>
        <legend className="mb-1 text-xs font-medium text-muted-foreground">{t("kind")}</legend>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
          {KINDS.map((k) => (
            <label
              key={k}
              className="cursor-pointer rounded-md px-1.5 py-1.5 text-center text-xs font-medium text-muted-foreground transition has-[:checked]:bg-background has-[:checked]:text-site has-[:checked]:shadow-sm"
              data-testid={`kind-${k}`}
            >
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {t(`kinds.${k}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <SiteField label={t("firstName")} name="firstName" error={errors.firstName}>
          <input id="firstName" name="firstName" autoComplete="given-name" className={siteInput} aria-invalid={!!errors.firstName || undefined} />
        </SiteField>
        <SiteField label={t("lastName")} name="lastName" error={errors.lastName}>
          <input id="lastName" name="lastName" autoComplete="family-name" className={siteInput} aria-invalid={!!errors.lastName || undefined} />
        </SiteField>
      </div>
      <SiteField label={t("email")} name="email" error={errors.email}>
        <input id="email" name="email" type="email" autoComplete="email" className={siteInput} aria-invalid={!!errors.email || undefined} />
      </SiteField>
      <SiteField label={needsPhone ? t("phoneRequired") : t("phone")} name="phone" error={errors.phone}>
        <input id="phone" name="phone" type="tel" autoComplete="tel" className={siteInput} aria-invalid={!!errors.phone || undefined} />
      </SiteField>
      <SiteField label={t("message")} name="message" error={errors.message}>
        <textarea id="message" name="message" rows={3} placeholder={t("messagePlaceholder")} className={`${siteInput} h-auto py-2`} />
      </SiteField>
      <ConsentBoxes />
      <SiteButton pending={pending} testId="website-enquiry-send" className="w-full">
        <Send className="size-4" aria-hidden />
        {pending ? t("sending") : t("send")}
      </SiteButton>
    </form>
  );
}
