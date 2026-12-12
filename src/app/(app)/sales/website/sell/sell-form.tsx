"use client";

import { startTransition, useActionState, useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Calculator, Send } from "lucide-react";
import { notifyChanged } from "@/lib/client-events";
import { formatMoney } from "@/lib/money";
import type { WebEnquiryPlan } from "@/modules/sales";
import { Confirmation, ConsentBoxes, SiteButton, SiteField, siteInput } from "@/components/website/form-parts";
import { estimateMyCarAction, sendSellMyCarAction } from "../actions";

const FUELS = ["PETROL", "DIESEL", "HYBRID", "PLUGIN_HYBRID", "ELECTRIC", "LPG"] as const;
const PLANS = ["SELL_ONLY", "REPLACE_USED", "REPLACE_NEW"] as const satisfies readonly WebEnquiryPlan[];
const EMPTY = { make: "", model: "", version: "", firstRegistration: "", mileage: "", fuel: "PETROL", registration: "", vin: "" };
type Car = typeof EMPTY;
type Estimate = { estimateCents: number; lowCents: number; highCents: number };
type Site = { id: string; name: string; city: string | null };

/** Step 1 values the car (nothing saved); step 2 sends the request with the car (D-096). */
export function SellForm({ sites, makes, models }: { sites: Site[]; makes: string[]; models: { make: string; model: string }[] }) {
  const t = useTranslations("website.sell");
  const tf = useTranslations("sales.fuels");
  const [car, setCar] = useState<Car>(EMPTY);
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [estimating, startEstimate] = useTransition();
  const [round, setRound] = useState(0);

  const edit = (key: keyof Car) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setCar((c) => ({ ...c, [key]: e.target.value }));
    setEstimate(null);
  };
  const getEstimate = () =>
    startEstimate(async () => {
      const res = await estimateMyCarAction(car);
      if (res.ok) {
        setEstimate(res.data);
        setErrors({});
        setMessage(null);
      } else {
        setErrors(res.error.fieldErrors ?? {});
        setMessage(Object.keys(res.error.fieldErrors ?? {}).length ? null : res.error.message);
      }
    });
  const suggestions = models.filter((m) => m.make.toLowerCase() === car.make.trim().toLowerCase());
  const input = (key: keyof Car, props: React.ComponentProps<"input"> = {}) => (
    <input id={`car-${key}`} name={key} value={car[key]} onChange={edit(key)} className={siteInput} aria-invalid={!!errors[key] || undefined} data-testid={`sell-${key}`} {...props} />
  );

  return (
    <div className="space-y-6">
      <form
        noValidate
        className="space-y-4 rounded-2xl border bg-card p-5"
        data-testid="website-sell-car"
        onSubmit={(e) => {
          e.preventDefault();
          getEstimate();
        }}
      >
        <h3 className="font-semibold tracking-tight">{t("step1")}</h3>
        {message && (
          <p className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive" role="alert">
            {message}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <SiteField label={t("make")} name="car-make" error={errors.make}>
            {input("make", { list: "website-makes", autoComplete: "off" })}
          </SiteField>
          <SiteField label={t("model")} name="car-model" error={errors.model}>
            {input("model", { list: "website-models", autoComplete: "off" })}
          </SiteField>
          <SiteField label={t("version")} name="car-version" error={errors.version} className="sm:col-span-2">
            {input("version")}
          </SiteField>
          <SiteField label={t("firstRegistration")} name="car-firstRegistration" error={errors.firstRegistration}>
            {input("firstRegistration", { type: "date" })}
          </SiteField>
          <SiteField label={t("mileage")} name="car-mileage" error={errors.mileage}>
            {input("mileage", { inputMode: "numeric" })}
          </SiteField>
          <SiteField label={t("fuel")} name="car-fuel" error={errors.fuel}>
            <select id="car-fuel" value={car.fuel} onChange={edit("fuel")} className={siteInput} data-testid="sell-fuel">
              {FUELS.map((f) => (
                <option key={f} value={f}>
                  {tf(f)}
                </option>
              ))}
            </select>
          </SiteField>
          <SiteField label={t("registration")} name="car-registration" error={errors.registration}>
            {input("registration", { placeholder: "AB-123-CD", autoComplete: "off" })}
          </SiteField>
          <SiteField label={t("vin")} name="car-vin" error={errors.vin} hint={t("vinHint")} className="sm:col-span-2">
            {input("vin", { autoComplete: "off" })}
          </SiteField>
        </div>
        <datalist id="website-makes">
          {makes.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
        <datalist id="website-models">
          {suggestions.map((m) => (
            <option key={m.model} value={m.model} />
          ))}
        </datalist>
        <SiteButton pending={estimating} testId="website-estimate-button">
          <Calculator className="size-4" aria-hidden />
          {estimating ? t("estimating") : t("estimate")}
        </SiteButton>
      </form>

      {estimate && (
        <>
          <div className="rounded-2xl border border-site/30 bg-site-soft p-5" data-testid="website-estimate">
            <p className="text-sm text-muted-foreground">{t("worthLabel")}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">
              {t("worth", { low: formatMoney(estimate.lowCents, { decimals: false }), high: formatMoney(estimate.highCents, { decimals: false }) })}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">{t("estimateText", { estimate: formatMoney(estimate.estimateCents, { decimals: false }) })}</p>
          </div>
          <ContactStep
            key={round}
            car={car}
            sites={sites}
            onAgain={() => {
              setRound((r) => r + 1);
              setCar(EMPTY);
              setEstimate(null);
            }}
          />
        </>
      )}
    </div>
  );
}

function ContactStep({ car, sites, onAgain }: { car: Car; sites: Site[]; onAgain: () => void }) {
  const t = useTranslations("website.sell");
  const te = useTranslations("website.enquiry");
  const [state, action, pending] = useActionState(sendSellMyCarAction, null);
  const [siteId, setSiteId] = useState("");
  useEffect(() => {
    if (state?.ok) notifyChanged();
  }, [state]);

  if (state?.ok) return <Confirmation data={state.data} siteName={sites.find((s) => s.id === siteId)?.name ?? ""} onAgain={onAgain} />;
  const errors = state && !state.ok ? (state.error.fieldErrors ?? {}) : {};
  return (
    <form
      noValidate
      className="space-y-4 rounded-2xl border bg-card p-5"
      data-testid="website-sell-contact"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        for (const [k, v] of Object.entries(car)) fd.set(`car.${k}`, v);
        startTransition(() => action(fd));
      }}
    >
      <h3 className="font-semibold tracking-tight">{t("step2")}</h3>
      {state && !state.ok && !Object.keys(errors).length && (
        <p className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive" role="alert">
          {state.error.message}
        </p>
      )}
      <fieldset>
        <legend className="mb-1 text-xs font-medium text-muted-foreground">{t("plan")}</legend>
        <div className="grid gap-1.5 sm:grid-cols-3">
          {PLANS.map((p) => (
            <label key={p} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition has-[:checked]:border-site has-[:checked]:bg-site-soft" data-testid={`plan-${p}`}>
              <input type="radio" name="plan" value={p} className="accent-site" />
              {t(`plans.${p}`)}
            </label>
          ))}
        </div>
        {errors.plan && <p className="mt-1 text-xs text-destructive">{errors.plan[0]}</p>}
      </fieldset>
      <SiteField label={t("site")} name="siteId" error={errors.siteId}>
        <select id="siteId" name="siteId" value={siteId} onChange={(e) => setSiteId(e.target.value)} className={siteInput} data-testid="sell-site">
          <option value="">{t("chooseSite")}</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </SiteField>
      <div className="grid grid-cols-2 gap-3">
        <SiteField label={te("firstName")} name="firstName" error={errors.firstName}>
          <input id="firstName" name="firstName" autoComplete="given-name" className={siteInput} aria-invalid={!!errors.firstName || undefined} />
        </SiteField>
        <SiteField label={te("lastName")} name="lastName" error={errors.lastName}>
          <input id="lastName" name="lastName" autoComplete="family-name" className={siteInput} aria-invalid={!!errors.lastName || undefined} />
        </SiteField>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SiteField label={te("email")} name="email" error={errors.email}>
          <input id="email" name="email" type="email" autoComplete="email" className={siteInput} aria-invalid={!!errors.email || undefined} />
        </SiteField>
        <SiteField label={te("phone")} name="phone" error={errors.phone}>
          <input id="phone" name="phone" type="tel" autoComplete="tel" className={siteInput} aria-invalid={!!errors.phone || undefined} />
        </SiteField>
      </div>
      <SiteField label={te("message")} name="message" error={errors.message}>
        <textarea id="message" name="message" rows={2} placeholder={t("messagePlaceholder")} className={`${siteInput} h-auto py-2`} />
      </SiteField>
      <ConsentBoxes />
      <SiteButton pending={pending} testId="website-sell-send">
        <Send className="size-4" aria-hidden />
        {pending ? te("sending") : t("send")}
      </SiteButton>
    </form>
  );
}
