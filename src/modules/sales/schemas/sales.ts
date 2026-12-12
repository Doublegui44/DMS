import { z } from "zod";
import { parseEuros } from "@/lib/money";
import { isValidFrenchPlate, isValidVin, normalisePlate, normaliseVin } from "@/modules/core";
import { WEB_ENQUIRY_KINDS, WEB_ENQUIRY_PLANS } from "../domain/website";

export const LEAD_SOURCES = ["WALK_IN", "PHONE", "WEB", "REFERRAL", "RETURNING", "EVENT"] as const;
export const FUELS = ["PETROL", "DIESEL", "HYBRID", "PLUGIN_HYBRID", "ELECTRIC", "LPG"] as const;
/** Methods for money the dealer takes or pays itself (finance company and trade-in are recorded by sales). */
export const MONEY_METHODS = ["TRANSFER", "CARD", "CHEQUE", "CASH"] as const;

const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

/** Euros typed by the user ("12 500,00") → cents; numbers are cents already (service and CLI callers). */
function toCents(v: unknown): unknown {
  if (v === "" || v === null || v === undefined) return undefined;
  if (typeof v === "number") return v;
  try {
    return parseEuros(String(v));
  } catch {
    return Number.NaN;
  }
}
const euros = z.preprocess(toCents, z.number({ invalid_type_error: "Invalid amount" }).int("Invalid amount").min(0, "Must be positive").default(0));
const positiveEuros = z.preprocess(
  toCents,
  z.number({ required_error: "Amount is required", invalid_type_error: "Invalid amount" }).int("Invalid amount").positive("Must be positive"),
);
const optionalEuros = z.preprocess(toCents, z.number({ invalid_type_error: "Invalid amount" }).int("Invalid amount").positive("Must be positive").optional());
const optionalDate = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : new Date(String(v))), z.date().nullable());
const int = z.coerce.number({ invalid_type_error: "Must be a number" }).int("Must be a whole number");

const vin = z
  .string({ required_error: "VIN is required" })
  .transform(normaliseVin)
  .refine(isValidVin, "VIN must be 17 characters, without I, O or Q");
const plate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : normalisePlate(v)))
  .refine((v) => v === null || isValidFrenchPlate(v), "Plate format is AB-123-CD")
  .nullable()
  .optional();

// ── Leads ────────────────────────────────────────────────────

export const leadInputSchema = z.object({
  siteId: z.string().min(1, "Site is required"),
  customerId: z.string().min(1, "Customer is required"),
  salespersonId: optionalText,
  source: z.enum(LEAD_SOURCES),
  interest: z.enum(["VN", "VO"]),
  description: optionalText,
});
export type LeadInput = z.input<typeof leadInputSchema>;

// ── Quotes ───────────────────────────────────────────────────

/** The customer's car, appraised. `vehicleId` when it is already known (serviced here, sold by us…). */
export const tradeInInputSchema = z.object({
  vehicleId: optionalText,
  vin,
  registration: plate,
  make: z.string().trim().min(1, "Make is required"),
  model: z.string().trim().min(1, "Model is required"),
  version: z.string().trim().default(""),
  firstRegistration: optionalDate,
  mileage: int.min(0, "Mileage cannot be negative"),
  fuel: z.enum(FUELS),
  marketValueCents: positiveEuros,
  estimatedRepairCents: euros,
  offerCents: positiveEuros,
  notes: optionalText,
});
export type TradeInInput = z.input<typeof tradeInInputSchema>;

/** A used car to value on the market price feed (D-083). */
export const marketQueryInputSchema = z.object({
  make: z.string().trim().min(1, "Make is required"),
  model: z.string().trim().min(1, "Model is required"),
  firstRegistration: z.coerce.date({ errorMap: () => ({ message: "Enter the first registration date" }) }),
  mileage: int.min(0, "Mileage cannot be negative"),
  fuel: z.enum(FUELS),
});
/** Form values as typed (strings), parsed by the service. */
export type MarketQueryInput = { make: string; model: string; firstRegistration: string | Date; mileage: string | number; fuel: string };

export const financingInputSchema = z.object({
  kind: z.enum(["LOAN", "LEASE"]).default("LOAN"),
  lender: z.string().trim().min(1, "Choose a lender"),
  principalCents: positiveEuros,
  months: int,
  /** Defaults to the lender's standard rate (settings). */
  aprBp: int.min(0).max(3_000).optional(),
  residualCents: euros,
});
export type FinancingInput = z.input<typeof financingInputSchema>;

export const quoteInputSchema = z
  .object({
    leadId: z.string().min(1),
    /** A stock vehicle (VN in stock or on order, VO for sale)… */
    vehicleId: optionalText,
    /** …or a new vehicle to order from the manufacturer. */
    catalogueVersionId: optionalText,
    optionIds: z.array(z.string()).default([]),
    colour: optionalText,
    accessories: z
      .array(z.object({ label: z.string().trim().min(1, "Label is required").max(120), priceExclVatCents: euros, costCents: euros }))
      .default([]),
    addOnIds: z.array(z.string()).default([]),
    discountInclVatCents: euros,
    applyOemIncentive: z.boolean().default(true),
    includeRegistration: z.boolean().default(true),
    tradeIn: tradeInInputSchema.nullable().optional(),
    financing: financingInputSchema.nullable().optional(),
    notes: optionalText,
  })
  .refine((q) => !!q.vehicleId !== !!q.catalogueVersionId, { message: "Choose a stock vehicle or a version to order", path: ["vehicleId"] });
export type QuoteInput = z.input<typeof quoteInputSchema>;
export type QuoteData = z.output<typeof quoteInputSchema>;

// ── Orders ───────────────────────────────────────────────────

export const depositInputSchema = z.object({
  amountCents: positiveEuros,
  method: z.enum(MONEY_METHODS),
  reference: optionalText,
});
export type DepositInput = z.input<typeof depositInputSchema>;

export const deliveryInputSchema = z.object({
  mileage: z.preprocess((v) => (v === "" || v === null || v === undefined ? undefined : v), int.min(0).optional()),
  registration: plate,
});
export type DeliveryInput = z.input<typeof deliveryInputSchema>;

/** The manufacturer pushes a factory order back (OEM portal mock, D-084). */
export const factoryDelayInputSchema = z.object({
  days: z.coerce.number({ invalid_type_error: "Must be a number" }).int("Must be a whole number").min(1, "At least one day").max(90, "At most 90 days"),
  reason: z.string().trim().min(3, "Give a reason").max(200),
});
export type FactoryDelayInput = { days: number | string; reason: string };

export const reasonSchema = z.object({ reason: z.string().trim().min(3, "Give a reason").max(300) });

// ── New-vehicle stock ────────────────────────────────────────

export const stockOrderInputSchema = z.object({
  siteId: z.string().min(1, "Site is required"),
  catalogueVersionId: z.string().min(1, "Choose a version"),
  optionIds: z.array(z.string()).default([]),
  colour: optionalText,
});
export type StockOrderInput = z.input<typeof stockOrderInputSchema>;

export const receiveVehicleSchema = z.object({
  /** Manufacturer's invoice amount excl. VAT; defaults to the expected dealer cost. */
  costCents: optionalEuros,
});
export type ReceiveVehicleInput = z.input<typeof receiveVehicleSchema>;

// ── Used-vehicle stock ───────────────────────────────────────

export const voVehicleSchema = z.object({
  vin,
  registration: plate,
  brandId: optionalText,
  make: z.string().trim().min(1, "Make is required"),
  model: z.string().trim().min(1, "Model is required"),
  version: z.string().trim().default(""),
  firstRegistration: optionalDate,
  mileage: int.min(0),
  fuel: z.enum(FUELS),
  co2: z.preprocess((v) => (v === "" || v === null || v === undefined ? null : v), int.min(0).nullable()),
  powerHp: z.preprocess((v) => (v === "" || v === null || v === undefined ? null : v), int.min(0).nullable()),
  colour: optionalText,
});

export const voPurchaseInputSchema = z
  .object({
    siteId: z.string().min(1, "Site is required"),
    source: z.enum(["PRIVATE", "PROFESSIONAL"]),
    /** Private seller (a customer record). */
    customerId: optionalText,
    /** Professional seller. */
    supplierId: optionalText,
    /** Professional seller: STANDARD if it charges VAT (resold with VAT), MARGIN otherwise. Private: always MARGIN. */
    vatRegime: z.enum(["STANDARD", "MARGIN"]).default("MARGIN"),
    priceCents: positiveEuros,
    supplierReference: optionalText,
    /** A private seller is paid at once. */
    paymentMethod: z.enum(["TRANSFER", "CHEQUE"]).default("TRANSFER"),
    listPriceCents: optionalEuros,
    vehicle: voVehicleSchema,
  })
  .superRefine((p, ctx) => {
    if (p.source === "PRIVATE" && !p.customerId) ctx.addIssue({ code: "custom", path: ["customerId"], message: "Choose the seller" });
    if (p.source === "PRIVATE" && p.vatRegime !== "MARGIN") ctx.addIssue({ code: "custom", path: ["vatRegime"], message: "A private seller charges no VAT" });
    if (p.source === "PROFESSIONAL" && !p.supplierId) ctx.addIssue({ code: "custom", path: ["supplierId"], message: "Choose the supplier" });
  });
export type VoPurchaseInput = z.input<typeof voPurchaseInputSchema>;

export const vehicleCostInputSchema = z.object({
  kind: z.enum(["RECONDITIONING", "TRANSPORT", "OTHER"]),
  label: z.string().trim().min(2, "Label is required").max(120),
  amountCents: positiveEuros,
  supplierId: z.string().min(1, "Supplier is required"),
  supplierReference: optionalText,
});
export type VehicleCostInput = z.input<typeof vehicleCostInputSchema>;

export const repriceInputSchema = z.object({
  listPriceCents: positiveEuros,
  reason: optionalText,
});
export type RepriceInput = z.input<typeof repriceInputSchema>;

// ── The group's website (mock, D-096) ────────────────────────

const checkbox = z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean());
const optionalVin = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : normaliseVin(v)))
  .refine((v) => v === null || isValidVin(v), "VIN must be 17 characters, without I, O or Q")
  .nullable()
  .optional();

/** The visitor's own car in "sell your car": enough to value it, plus its plate and VIN if they know them. */
export const sellCarInputSchema = z.object({
  make: z.string().trim().min(1, "Make is required").max(40),
  model: z.string().trim().min(1, "Model is required").max(40),
  version: z.string().trim().max(80).default(""),
  firstRegistration: z.coerce.date({ errorMap: () => ({ message: "Enter the first registration date" }) }),
  mileage: int.min(0, "Mileage cannot be negative").max(600_000, "Check the mileage"),
  fuel: z.enum(FUELS),
  registration: plate,
  vin: optionalVin,
});
/** Form values as typed (strings), parsed by the service. */
export type SellCarInput = { make: string; model: string; version?: string; firstRegistration: string | Date; mileage: string | number; fuel: string; registration?: string | null; vin?: string | null };

export const webEnquiryInputSchema = z
  .object({
    kind: z.enum(WEB_ENQUIRY_KINDS),
    /** The advertised car (every kind but SELL_MY_CAR). */
    vehicleId: optionalText,
    /** The dealership chosen for "sell your car" (an advert's enquiry goes to the car's site). */
    siteId: optionalText,
    firstName: z.string().trim().min(1, "First name is required").max(60),
    lastName: z.string().trim().min(1, "Last name is required").max(60),
    email: z.string().trim().toLowerCase().min(1, "Email is required").max(120).email("Invalid email"),
    phone: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v))
      .refine((v) => v === null || /^[+0-9 .()-]{6,30}$/.test(v), "Invalid phone number")
      .nullable()
      .optional(),
    message: z
      .string()
      .trim()
      .max(1000, "At most 1,000 characters")
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional(),
    consentEmail: checkbox.default(false),
    consentSms: checkbox.default(false),
    consentPhone: checkbox.default(false),
    plan: z.enum(WEB_ENQUIRY_PLANS).nullable().optional(),
    car: sellCarInputSchema.nullable().optional(),
  })
  .superRefine((e, ctx) => {
    if (e.kind === "SELL_MY_CAR") {
      if (!e.siteId) ctx.addIssue({ code: "custom", path: ["siteId"], message: "Choose a dealership" });
      if (!e.plan) ctx.addIssue({ code: "custom", path: ["plan"], message: "Say what you plan to do" });
      if (!e.car) ctx.addIssue({ code: "custom", path: ["car"], message: "Describe your car" });
    } else if (!e.vehicleId) ctx.addIssue({ code: "custom", path: ["vehicleId"], message: "Choose a car" });
    if ((e.kind === "CALLBACK" || e.kind === "TEST_DRIVE") && !e.phone) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "Give a phone number so we can call you" });
    }
  });
/** Form values as typed: the car's fields may still be strings, parsed by the service. */
export type WebEnquiryInput = Omit<z.input<typeof webEnquiryInputSchema>, "car"> & { car?: SellCarInput | null };
export type WebEnquiryData = z.output<typeof webEnquiryInputSchema>;
