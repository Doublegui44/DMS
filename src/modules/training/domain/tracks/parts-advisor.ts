import type { Track } from "../curriculum";

/** The parts advisor: the counter, trade prices, superseded numbers, and stock leaving at PMP. */
export const PARTS_ADVISOR: Track = {
  key: "partsAdvisor",
  roles: ["PARTS_ADVISOR", "PARTS_MANAGER"],
  missions: [
    {
      key: "counter1",
      track: "partsAdvisor",
      role: "PARTS_ADVISOR",
      minutes: 15,
      setup: "tradeCustomer",
      show: ["oldNumber", "newNumber"],
      steps: [
        {
          key: "create",
          rule: { kind: "audit", action: "counter_sale.create", where: { customerId: "$customer" }, bind: { sale: "entityId" } },
          href: "/parts/counter/new?customer=$customer",
          nav: "counter",
          targets: ["counter-customer"],
          terms: ["priceClass", "paymentTerms"],
        },
        {
          key: "addLine",
          rule: { kind: "audit", action: "counter_sale.add_line", on: "sale", where: { requestedNumber: "$oldNumber" } },
          href: "/parts/counter/$sale",
          targets: ["counter-line-part", "counter-line-qty"],
          terms: ["supersession", "priceClass"],
        },
        { key: "confirm", rule: { kind: "audit", action: "counter_sale.confirm", on: "sale" }, href: "/parts/counter/$sale", targets: ["counter-confirm"], terms: ["reservation"] },
        {
          key: "invoice",
          rule: { kind: "event", type: "CounterSaleInvoiced", where: { counterSaleId: "$sale" }, bind: { invoice: "invoiceId" } },
          href: "/parts/counter/$sale",
          targets: ["counter-pay"],
          terms: ["invoice", "receivable", "pmp"],
        },
        { key: "stock", rule: { kind: "visit", path: "/parts/stock/$stockItem" }, href: "/parts/stock/$stockItem", targets: ["stock-ledger"], resource: "parts.stock", terms: ["pmp"] },
      ],
      quiz: [
        { key: "price", options: ["a", "b", "c"], answer: "b" },
        { key: "supersession", options: ["a", "b", "c"], answer: "a" },
        { key: "confirm", options: ["a", "b", "c"], answer: "b" },
        { key: "cost", options: ["a", "b", "c"], answer: "c" },
      ],
    },
  ],
};
