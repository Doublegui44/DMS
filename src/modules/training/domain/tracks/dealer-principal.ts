import type { Track } from "../curriculum";

/** The dealer principal: the group's numbers, and the decisions nobody else may take. */
export const DEALER_PRINCIPAL: Track = {
  key: "dealerPrincipal",
  roles: ["DEALER_PRINCIPAL"],
  missions: [
    {
      key: "group1",
      track: "dealerPrincipal",
      role: "DEALER_PRINCIPAL",
      minutes: 15,
      setup: "bigDiscount",
      show: ["quoteNumber"],
      steps: [
        { key: "dashboard", rule: { kind: "visit", path: "/dashboard" }, href: "/dashboard", nav: "dashboard", targets: ["role-dashboard"], terms: ["frontEndMargin", "backEndMargin"] },
        {
          key: "approve",
          rule: { kind: "event", type: "QuoteStatusChanged", where: { quoteId: "$quote", from: "PENDING_APPROVAL" } },
          href: "/sales/quotes/$quote",
          targets: ["quote-dealer-view", "quote-approval"],
          terms: ["discountApproval"],
        },
        { key: "stock", rule: { kind: "visit", path: "/accounting/reports/stock-value" }, href: "/accounting/reports/stock-value", nav: "reports", resource: "accounting.report", terms: ["stockAgeing", "vn", "vo"] },
        { key: "pnl", rule: { kind: "visit", path: "/accounting/reports/pnl" }, href: "/accounting/reports/pnl", nav: "reports", resource: "accounting.report", terms: ["afterSales", "absorption"] },
      ],
      quiz: [
        { key: "level", options: ["a", "b", "c"], answer: "c" },
        { key: "stock", options: ["a", "b", "c"], answer: "a" },
        { key: "absorption", options: ["a", "b", "c"], answer: "b" },
      ],
    },
  ],
};
