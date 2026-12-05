import type { Track } from "../curriculum";

/** The salesperson: from a customer at the door to the keys handed over. */
export const SALESPERSON: Track = {
  key: "salesperson",
  roles: ["SALESPERSON", "SALES_MANAGER"],
  missions: [
    {
      key: "sales1",
      track: "salesperson",
      role: "SALESPERSON",
      minutes: 10,
      steps: [
        { key: "search", rule: { kind: "visit", path: "/customers" }, href: "/customers", nav: "customers", targets: ["table-search"], resource: "customer" },
        {
          key: "create",
          rule: { kind: "event", type: "CustomerCreated", by: "me", bind: { customer: "customerId" } },
          href: "/customers/new",
          targets: ["form-submit"],
          terms: ["receivable"],
        },
        {
          key: "lead",
          rule: { kind: "event", type: "LeadCreated", where: { customerId: "$customer" }, bind: { lead: "leadId" } },
          href: "/sales/leads/new?customer=$customer&interest=VN",
          targets: ["form-submit"],
          terms: ["lead", "vn", "vo"],
        },
        { key: "pipeline", rule: { kind: "visit", path: "/sales/pipeline" }, href: "/sales/pipeline", nav: "pipeline", targets: ["pipeline-card"], terms: ["pipeline"] },
      ],
      quiz: [
        { key: "search", options: ["a", "b", "c"], answer: "a" },
        { key: "lead", options: ["a", "b", "c"], answer: "b" },
        { key: "shared", options: ["a", "b", "c"], answer: "c" },
      ],
    },
    {
      key: "sales2",
      track: "salesperson",
      role: "SALESPERSON",
      minutes: 25,
      setup: "newCarLead",
      steps: [
        { key: "openLead", rule: { kind: "visit", path: "/sales/leads/$lead" }, href: "/sales/leads/$lead", targets: ["lead-new-quote"], terms: ["lead"] },
        { key: "choose", rule: { kind: "ack" }, href: "/sales/quotes/new?lead=$lead", targets: ["quote-vehicle"], terms: ["listPrice", "vn"] },
        { key: "tradeIn", rule: { kind: "ack" }, targets: ["tradein-toggle", "tradein-own-car", "tradein-market-feed-ask", "tradein-market-feed-use"], terms: ["tradeIn", "marketValue", "overAllowance"] },
        {
          key: "save",
          rule: { kind: "event", type: "QuoteCreated", where: { leadId: "$lead" }, bind: { quote: "quoteId" } },
          targets: ["quote-discount", "quote-send"],
          terms: ["quote", "discountApproval", "frontEndMargin"],
        },
        { key: "askApproval", rule: { kind: "event", type: "QuoteStatusChanged", where: { quoteId: "$quote", to: "PENDING_APPROVAL" } }, href: "/sales/quotes/$quote", targets: ["quote-send", "quote-submit"], terms: ["discountApproval"] },
        {
          key: "approved",
          rule: { kind: "event", type: "QuoteStatusChanged", where: { quoteId: "$quote", from: "PENDING_APPROVAL", to: "SENT" } },
          href: "/sales/quotes/$quote",
          colleague: { script: "approveQuote", role: "SALES_MANAGER" },
        },
        {
          key: "signs",
          rule: { kind: "event", type: "SalesOrderConfirmed", where: { quoteId: "$quote" }, bind: { order: "orderId", vehicle: "vehicleId", tradeInCar: "tradeInVehicleId" } },
          href: "/sales/quotes/$quote",
          targets: ["quote-accept"],
          terms: ["orderForm", "reservation", "policeRegister"],
        },
        {
          key: "invoice",
          rule: { kind: "event", type: "SalesOrderInvoiced", where: { orderId: "$order" }, bind: { invoice: "invoiceId" } },
          href: "/sales/orders/$order",
          targets: ["order-invoice-action"],
          colleague: { script: "invoiceOrder", role: "SALES_MANAGER" },
          terms: ["invoice", "costOfSale", "journalEntry"],
        },
        {
          key: "payment",
          // The balance in money: invoicing already records the trade-in (and any finance company) as payments.
          rule: { kind: "audit", action: "payment.record", where: { customerId: "$customer", sourceId: "$order", direction: "IN", method: ["TRANSFER", "CARD", "CHEQUE", "CASH"] } },
          href: "/sales/orders/$order",
          targets: ["payment-amount"],
          colleague: { script: "orderPayment", role: "SALES_MANAGER" },
          terms: ["receivable"],
        },
        {
          key: "handOver",
          rule: { kind: "event", type: "SalesOrderDelivered", where: { orderId: "$order" } },
          href: "/sales/orders/$order",
          targets: ["delivery-registration"],
          terms: ["commission", "backEndMargin"],
        },
      ],
      quiz: [
        { key: "approval", options: ["a", "b", "c"], answer: "b" },
        { key: "overAllowance", options: ["a", "b", "c"], answer: "c" },
        { key: "signature", options: ["a", "b", "c"], answer: "a" },
        { key: "commission", options: ["a", "b", "c"], answer: "b" },
      ],
    },
    {
      key: "sales3",
      track: "salesperson",
      role: "SALESPERSON",
      minutes: 15,
      setup: "usedCarLead",
      steps: [
        { key: "openLead", rule: { kind: "visit", path: "/sales/leads/$lead" }, href: "/sales/leads/$lead", targets: ["lead-new-quote"], terms: ["vo"] },
        {
          key: "quote",
          rule: { kind: "event", type: "QuoteCreated", where: { leadId: "$lead" }, bind: { quote: "quoteId" } },
          href: "/sales/quotes/new?lead=$lead",
          targets: ["quote-vehicle", "quote-send"],
          terms: ["stockAgeing"],
        },
        {
          key: "send",
          rule: { kind: "event", type: "QuoteStatusChanged", where: { quoteId: "$quote", to: "SENT" } },
          href: "/sales/quotes/$quote",
          targets: ["quote-submit"],
          colleague: { script: "approveQuote", role: "SALES_MANAGER" },
        },
        {
          key: "signs",
          rule: { kind: "event", type: "SalesOrderConfirmed", where: { quoteId: "$quote" }, bind: { order: "orderId", vehicle: "vehicleId" } },
          href: "/sales/quotes/$quote",
          targets: ["quote-accept"],
        },
        {
          key: "invoice",
          rule: { kind: "event", type: "SalesOrderInvoiced", where: { orderId: "$order" }, bind: { invoice: "invoiceId" } },
          href: "/sales/orders/$order",
          targets: ["order-invoice-action"],
          colleague: { script: "invoiceOrder", role: "SALES_MANAGER" },
          terms: ["marginVat"],
        },
        { key: "register", rule: { kind: "visit", path: "/sales/police-register" }, href: "/sales/police-register", nav: "policeRegister", resource: "sales.vo_stock", terms: ["policeRegister"] },
      ],
      quiz: [
        { key: "marginVat", options: ["a", "b", "c"], answer: "a" },
        { key: "register", options: ["a", "b", "c"], answer: "c" },
        { key: "ageing", options: ["a", "b", "c"], answer: "b" },
      ],
    },
  ],
};
