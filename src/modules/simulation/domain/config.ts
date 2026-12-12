import { z } from "zod";

/**
 * Rates of the scenario runner (D-071). Counts are per site and per open day (Monday–Saturday)
 * unless the name says otherwise; shares are between 0 and 1.
 */
export const simulationRatesSchema = z.object({
  /** New sales leads. */
  leadsPerDay: z.coerce.number().min(0).max(20).default(0.6),
  /** Share of leads interested in a new car (the rest want a used car). */
  vnShare: z.coerce.number().min(0).max(1).default(0.55),
  /** Leads lost after the first contact, before any quote. */
  lostEarlyRate: z.coerce.number().min(0).max(1).default(0.12),
  /** Sent quotes the customer accepts (the rest are declined or expire). */
  conversionRate: z.coerce.number().min(0).max(1).default(0.7),
  /** Quotes with a trade-in, and quotes with financing. */
  tradeInRate: z.coerce.number().min(0).max(1).default(0.3),
  financingRate: z.coerce.number().min(0).max(1).default(0.45),
  /** Signed orders cancelled within the cooling-off days. */
  cancellationRate: z.coerce.number().min(0).max(1).default(0.03),
  /** Used cars bought, per site and per week (from traders, or from private sellers). */
  voPurchasesPerWeek: z.coerce.number().min(0).max(20).default(1),
  /** Share of those bought from private sellers (margin VAT scheme, paid at once). */
  privateVoShare: z.coerce.number().min(0).max(1).default(0.3),
  /** New cars in stock or on order per brand below which a stock order is placed. */
  vnStockTarget: z.coerce.number().int().min(0).max(100).default(18),
  /** Enquiries from the website's adverts (each becomes, or joins, a web lead; D-096). */
  webEnquiriesPerDay: z.coerce.number().min(0).max(20).default(0.5),
  /** "Sell your car" requests from the website, per site and per week. */
  sellMyCarPerWeek: z.coerce.number().min(0).max(20).default(0.6),
  /** Mondays: % off used cars past the first ageing alert and not repriced for four weeks (0: none). */
  agedRepricePct: z.coerce.number().min(0).max(20).default(3),
  /** Workshop visits (appointments booked ahead plus walk-ins). */
  workshopVisitsPerDay: z.coerce.number().min(0).max(30).default(2.2),
  /** Share of visits booked ahead as appointments. */
  bookedShare: z.coerce.number().min(0).max(1).default(0.7),
  /** Visits where the technician finds more work to quote. */
  additionalWorkRate: z.coerce.number().min(0).max(1).default(0.15),
  /** Visits with an insurance job (bodywork sublet to a bodyshop, invoiced to the insurer). */
  insuranceJobRate: z.coerce.number().min(0).max(1).default(0.04),
  /** Used cars prepared by the workshop, per site and per week. */
  internalRepairsPerWeek: z.coerce.number().min(0).max(20).default(1.6),
  /** Parts counter sales. */
  counterSalesPerDay: z.coerce.number().min(0).max(30).default(1.6),
  /** Parts orders placed for a customer outside the Monday replenishment, per site and per week. */
  emergencyOrdersPerWeek: z.coerce.number().min(0).max(20).default(0.5),
  /** Supplier invoices whose price differs from the receipt (the parts manager approves most, rejects some). */
  supplierVarianceRate: z.coerce.number().min(0).max(1).default(0.12),
  /** Company invoices paid late (the rest are paid on their due date). */
  latePaymentRate: z.coerce.number().min(0).max(1).default(0.15),
  /** Random seed: the same seed on the same data gives the same run. */
  seed: z.coerce.number().int().min(0).default(7),
});

export type SimulationRates = z.infer<typeof simulationRatesSchema>;
export const DEFAULT_RATES: SimulationRates = simulationRatesSchema.parse({});

export const simulationInputSchema = z.object({
  days: z.coerce.number().int().min(1).max(366),
  /** One site's slug or id, or every site. */
  site: z.string().trim().optional().nullable(),
  rates: simulationRatesSchema.partial().default({}),
});
export type SimulationInput = z.input<typeof simulationInputSchema>;
