import type { Track } from "../curriculum";

/** "Discover the dealership": read-only, for every new hire, whatever their job. */
export const INTRO: Track = {
  key: "intro",
  roles: "ALL",
  missions: [
    {
      key: "intro1",
      track: "intro",
      role: null,
      minutes: 5,
      steps: [
        { key: "topBar", rule: { kind: "ack" }, targets: ["business-date", "site-switcher"], terms: ["site", "businessDate"] },
        { key: "dashboard", rule: { kind: "visit", path: "/dashboard" }, href: "/dashboard", nav: "dashboard", targets: ["role-dashboard"], resource: "dashboard" },
        { key: "menu", rule: { kind: "ack" }, targets: ["main-menu"] },
        { key: "account", rule: { kind: "ack" }, targets: ["user-menu", "role-switcher"] },
      ],
      quiz: [
        { key: "date", options: ["a", "b", "c"], answer: "b" },
        { key: "menu", options: ["a", "b", "c"], answer: "c" },
        { key: "sites", options: ["a", "b", "c"], answer: "a" },
      ],
    },
    {
      key: "intro2",
      track: "intro",
      role: null,
      minutes: 10,
      steps: [
        { key: "vnStock", rule: { kind: "visit", path: "/sales/vn-stock" }, href: "/sales/vn-stock", nav: "vnStock", resource: "sales.vn_stock", terms: ["vn", "oem", "stockAgeing"] },
        { key: "voStock", rule: { kind: "visit", path: "/sales/vo-stock" }, href: "/sales/vo-stock", nav: "voStock", resource: "sales.vo_stock", terms: ["vo", "tradeIn", "marginVat"] },
        { key: "planner", rule: { kind: "visit", path: "/workshop/planner" }, href: "/workshop/planner", nav: "planner", resource: "workshop.appointment", terms: ["afterSales", "labourTime", "ro"] },
        { key: "partsStock", rule: { kind: "visit", path: "/parts/stock" }, href: "/parts/stock", nav: "stock", resource: "parts.stock", terms: ["parts", "pmp"] },
        { key: "pnl", rule: { kind: "visit", path: "/accounting/reports/pnl" }, href: "/accounting/reports/pnl", nav: "reports", resource: "accounting.report", terms: ["frontEndMargin", "absorption"] },
      ],
      quiz: [
        { key: "steady", options: ["a", "b", "c"], answer: "c" },
        { key: "vo", options: ["a", "b", "c"], answer: "a" },
        { key: "pmp", options: ["a", "b", "c"], answer: "b" },
      ],
    },
    {
      key: "intro3",
      track: "intro",
      role: null,
      minutes: 10,
      setup: "deliveredOrder",
      steps: [
        { key: "order", rule: { kind: "visit", path: "/sales/orders/$order" }, href: "/sales/orders/$order", targets: ["order-steps"], resource: "sales.order", terms: ["orderForm"] },
        { key: "behind", rule: { kind: "ack" }, effects: "invoiceTx", terms: ["invoice", "journalEntry", "debitCredit", "costOfSale", "vat"] },
        { key: "vehicle", rule: { kind: "visit", path: "/vehicles/$vehicle" }, href: "/vehicles/$vehicle", resource: "vehicle" },
        { key: "customer", rule: { kind: "visit", path: "/customers/$customer" }, href: "/customers/$customer", resource: "customer", terms: ["receivable"] },
      ],
      quiz: [
        { key: "effects", options: ["a", "b", "c"], answer: "b" },
        { key: "debit", options: ["a", "b", "c"], answer: "a" },
        { key: "cost", options: ["a", "b", "c"], answer: "c" },
      ],
    },
  ],
};
