import type { Track } from "../curriculum";

/** The parts manager: stock levels, orders, receipts, supplier invoices, and stock that does not move. */
export const PARTS_MANAGER: Track = {
  key: "partsManager",
  roles: ["PARTS_MANAGER"],
  missions: [
    {
      key: "stock1",
      track: "partsManager",
      role: "PARTS_MANAGER",
      minutes: 20,
      setup: "reorderPart",
      show: ["partNumber"],
      steps: [
        { key: "levels", rule: { kind: "audit", action: "stock.levels", on: "item" }, href: "/parts/stock/$item", nav: "stock", targets: ["levels-min", "levels-max"], terms: ["minMax"] },
        {
          key: "suggest",
          rule: { kind: "audit", action: "purchase_order.suggest", by: "me", bind: { po: "entityId" } },
          href: "/parts/purchasing/suggestions",
          nav: "purchasing",
          targets: ["suggest-order-$partNumber"],
          terms: ["purchaseOrder"],
        },
        { key: "send", rule: { kind: "event", type: "PurchaseOrderSent", where: { purchaseOrderId: "$po" } }, href: "/parts/purchasing/$po", targets: ["po-send"], terms: ["oem"] },
        { key: "receive", rule: { kind: "event", type: "GoodsReceived", where: { purchaseOrderId: "$po" } }, href: "/parts/purchasing/$po", targets: ["po-receive"], terms: ["goodsReceipt", "accrual", "pmp"] },
        {
          key: "invoice",
          rule: { kind: "event", type: "SupplierInvoiceRecorded", by: "me", bind: { supplierInvoice: "supplierInvoiceId" } },
          href: "/parts/purchasing/invoices/new?supplier=$supplier",
          nav: "purchasing",
          targets: ["si-reference"],
          terms: ["threeWayMatch", "payable"],
        },
      ],
      quiz: [
        { key: "min", options: ["a", "b", "c"], answer: "a" },
        { key: "receipt", options: ["a", "b", "c"], answer: "b" },
        { key: "pmp", options: ["a", "b", "c"], answer: "c" },
        { key: "match", options: ["a", "b", "c"], answer: "a" },
      ],
    },
    {
      key: "stock2",
      track: "partsManager",
      role: "PARTS_MANAGER",
      minutes: 10,
      steps: [
        { key: "obsolete", rule: { kind: "visit", path: "/parts/stock/obsolete" }, href: "/parts/stock/obsolete", nav: "stock", resource: "parts.stock", terms: ["obsolescence"] },
        {
          key: "transfer",
          rule: { kind: "audit", action: "stock.transfer", by: "me", bind: { transfer: "entityId" } },
          href: "/parts/stock/transfers/new",
          nav: "stock",
          targets: ["transfer-to", "transfer-part-1", "transfer-qty-1"],
          terms: ["liaison", "pmp"],
        },
        { key: "sent", rule: { kind: "visit", path: "/parts/stock/transfers/$transfer" }, href: "/parts/stock/transfers/$transfer", resource: "parts.stock", terms: ["liaison"] },
      ],
      quiz: [
        { key: "cost", options: ["a", "b", "c"], answer: "a" },
        { key: "liaison", options: ["a", "b", "c"], answer: "b" },
        { key: "value", options: ["a", "b", "c"], answer: "c" },
      ],
    },
  ],
};
