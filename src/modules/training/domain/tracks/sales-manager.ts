import type { Track } from "../curriculum";

/** The sales manager: the margin, the used-car buying and the new-car stock. */
export const SALES_MANAGER: Track = {
  key: "salesManager",
  roles: ["SALES_MANAGER"],
  missions: [
    {
      key: "manager1",
      track: "salesManager",
      role: "SALES_MANAGER",
      minutes: 10,
      setup: "pendingDiscount",
      show: ["quoteNumber"],
      steps: [
        { key: "pipeline", rule: { kind: "visit", path: "/sales/pipeline" }, href: "/sales/pipeline", nav: "pipeline", targets: ["pipeline-card"], terms: ["pipeline"] },
        { key: "margin", rule: { kind: "visit", path: "/sales/quotes/$quote" }, href: "/sales/quotes/$quote", targets: ["quote-dealer-view"], terms: ["frontEndMargin", "backEndMargin", "commission"] },
        {
          key: "decide",
          rule: { kind: "event", type: "QuoteStatusChanged", where: { quoteId: "$quote", from: "PENDING_APPROVAL" } },
          href: "/sales/quotes/$quote",
          targets: ["quote-approval"],
          terms: ["discountApproval"],
        },
      ],
      quiz: [
        { key: "level", options: ["a", "b", "c"], answer: "c" },
        { key: "margin", options: ["a", "b", "c"], answer: "a" },
        { key: "self", options: ["a", "b", "c"], answer: "c" },
      ],
    },
    {
      key: "manager2",
      track: "salesManager",
      role: "SALES_MANAGER",
      minutes: 15,
      setup: "privateSeller",
      steps: [
        {
          key: "buy",
          rule: { kind: "event", type: "VoPurchased", on: "car", bind: { purchase: "voPurchaseId" } },
          href: "/sales/vo-stock/purchase?seller=$seller&vehicle=$car",
          nav: "voStock",
          targets: ["vo-market-ask", "vo-market-use", "vo-price"],
          terms: ["marketValue", "marginVat", "policeRegister"],
        },
        { key: "cost", rule: { kind: "event", type: "VehicleCostAdded", on: "car" }, href: "/sales/vo-stock/$car", targets: ["vo-add-cost"], terms: ["reconditioning"] },
        {
          key: "onSale",
          rule: { kind: "event", type: "VehicleStatusChanged", where: { vehicleId: "$car", to: "FOR_SALE" } },
          href: "/sales/vo-stock/$car",
          targets: ["vo-list-price"],
          terms: ["stockAgeing"],
        },
        { key: "register", rule: { kind: "visit", path: "/sales/police-register" }, href: "/sales/police-register", nav: "policeRegister", terms: ["policeRegister"] },
      ],
      quiz: [
        { key: "price", options: ["a", "b", "c"], answer: "a" },
        { key: "cost", options: ["a", "b", "c"], answer: "b" },
        { key: "vat", options: ["a", "b", "c"], answer: "b" },
      ],
    },
    {
      key: "manager3",
      track: "salesManager",
      role: "SALES_MANAGER",
      minutes: 15,
      setup: "builtFactoryOrder",
      show: ["foNumber"],
      steps: [
        {
          key: "order",
          rule: { kind: "event", type: "FactoryOrderPlaced", by: "me", bind: { newCar: "vehicleId" } },
          href: "/sales/vn-stock/order",
          nav: "vnStock",
          targets: ["stock-version"],
          terms: ["factoryOrder", "oem"],
        },
        { key: "portal", rule: { kind: "visit", path: "/sales/oem-portal" }, href: "/sales/oem-portal", nav: "oemPortal", targets: ["oem-row-$foNumber"], terms: ["oem"] },
        { key: "ship", rule: { kind: "audit", action: "factory_order.ship", on: "car" }, href: "/sales/oem-portal", targets: ["oem-ship-$foNumber"] },
        { key: "receive", rule: { kind: "event", type: "VehicleReceived", on: "car" }, href: "/sales/vn-stock/$car", targets: ["vn-receive"], terms: ["vn", "stockAgeing"] },
      ],
      quiz: [
        { key: "why", options: ["a", "b", "c"], answer: "a" },
        { key: "books", options: ["a", "b", "c"], answer: "b" },
        { key: "ageing", options: ["a", "b", "c"], answer: "b" },
      ],
    },
  ],
};
