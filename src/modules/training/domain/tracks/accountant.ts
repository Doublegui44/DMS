import type { Track } from "../curriculum";

/** The accountant: getting paid, paying suppliers, correcting without erasing, and the month-end. */
export const ACCOUNTANT: Track = {
  key: "accountant",
  roles: ["ACCOUNTANT"],
  missions: [
    {
      key: "acc1",
      track: "accountant",
      role: "ACCOUNTANT",
      minutes: 15,
      setup: "companyInvoice",
      steps: [
        { key: "invoice", rule: { kind: "visit", path: "/accounting/invoices/$invoice" }, href: "/accounting/invoices/$invoice", nav: "invoices", targets: ["invoice-due"], resource: "accounting.invoice", terms: ["invoice", "paymentTerms"] },
        { key: "entry", rule: { kind: "visit", path: "/accounting/entries/$entry" }, href: "/accounting/entries/$entry", nav: "entries", targets: ["entry-lines"], resource: "accounting.entry", terms: ["journalEntry", "receivable", "vat"] },
        {
          key: "payment",
          rule: { kind: "event", type: "PaymentRecorded", where: { customerId: "$customer", direction: "IN" }, bind: { payment: "paymentId" } },
          href: "/accounting/payments/new?customer=$customer",
          nav: "payments",
          terms: ["bank", "lettering"],
        },
        { key: "ledger", rule: { kind: "visit", path: "/accounting/ledgers/customer/$customer" }, href: "/accounting/ledgers/customer/$customer", nav: "ledgers", resource: "accounting.report", terms: ["lettering", "receivable"] },
        { key: "ageing", rule: { kind: "visit", path: "/accounting/reports/ageing" }, href: "/accounting/reports/ageing", nav: "reports", resource: "accounting.report", terms: ["ageing"] },
      ],
      quiz: [
        { key: "due", options: ["a", "b", "c"], answer: "b" },
        { key: "receivable", options: ["a", "b", "c"], answer: "a" },
        { key: "lettering", options: ["a", "b", "c"], answer: "c" },
      ],
    },
    {
      key: "acc2",
      track: "accountant",
      role: "ACCOUNTANT",
      minutes: 10,
      setup: "supplierInvoice",
      steps: [
        { key: "match", rule: { kind: "visit", path: "/parts/purchasing/invoices/$supplierInvoice" }, href: "/parts/purchasing/invoices/$supplierInvoice", nav: "purchasing", resource: "parts.purchase_order", terms: ["threeWayMatch", "accrual"] },
        { key: "pay", rule: { kind: "audit", action: "supplier_invoice.pay", on: "supplierInvoice" }, href: "/parts/purchasing/invoices/$supplierInvoice", targets: ["si-pay-method"], terms: ["payable", "bank"] },
        { key: "ledger", rule: { kind: "visit", path: "/accounting/ledgers/supplier/$supplier" }, href: "/accounting/ledgers/supplier/$supplier", nav: "ledgers", resource: "accounting.report", terms: ["lettering", "payable"] },
      ],
      quiz: [
        { key: "accrual", options: ["a", "b", "c"], answer: "a" },
        { key: "balance", options: ["a", "b", "c"], answer: "b" },
        { key: "match", options: ["a", "b", "c"], answer: "c" },
      ],
    },
    {
      key: "acc3",
      track: "accountant",
      role: "ACCOUNTANT",
      minutes: 10,
      steps: [
        {
          key: "post",
          rule: { kind: "event", type: "JournalEntryPosted", where: { sourceType: "MANUAL" }, by: "me", bind: { entry: "entryId" } },
          href: "/accounting/entries/new",
          nav: "entries",
          targets: ["entry-balance"],
          terms: ["od", "debitCredit", "vat"],
        },
        { key: "reverse", rule: { kind: "audit", action: "journal_entry.reverse", on: "entry" }, href: "/accounting/entries/$entry", targets: ["entry-reverse"], terms: ["reversal"] },
      ],
      quiz: [
        { key: "balance", options: ["a", "b", "c"], answer: "a" },
        { key: "mistake", options: ["a", "b", "c"], answer: "c" },
        { key: "why", options: ["a", "b", "c"], answer: "b" },
      ],
    },
    {
      key: "acc4",
      track: "accountant",
      role: "ACCOUNTANT",
      minutes: 15,
      steps: [
        { key: "trialBalance", rule: { kind: "visit", path: "/accounting/trial-balance" }, href: "/accounting/trial-balance", nav: "trialBalance", resource: "accounting.report", terms: ["trialBalance"] },
        { key: "pnl", rule: { kind: "visit", path: "/accounting/reports/pnl" }, href: "/accounting/reports/pnl", nav: "reports", resource: "accounting.report", terms: ["absorption"] },
        { key: "vat", rule: { kind: "visit", path: "/accounting/reports/vat" }, href: "/accounting/reports/vat", nav: "reports", resource: "accounting.report", terms: ["vatReturn"] },
        { key: "periods", rule: { kind: "visit", path: "/accounting/periods" }, href: "/accounting/periods", nav: "periods", resource: "accounting.period", terms: ["periodLock"] },
        { key: "lock", rule: { kind: "ack" }, terms: ["periodLock", "fec"] },
      ],
      quiz: [
        { key: "trial", options: ["a", "b", "c"], answer: "b" },
        { key: "vat", options: ["a", "b", "c"], answer: "a" },
        { key: "lock", options: ["a", "b", "c"], answer: "c" },
      ],
    },
  ],
};
