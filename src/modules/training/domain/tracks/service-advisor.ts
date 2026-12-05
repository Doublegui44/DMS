import type { Track } from "../curriculum";

/** The service advisor: the customer's contact in after-sales, from the phone call to the hand-back. */
export const SERVICE_ADVISOR: Track = {
  key: "serviceAdvisor",
  roles: ["SERVICE_ADVISOR", "SERVICE_MANAGER"],
  missions: [
    {
      key: "service1",
      track: "serviceAdvisor",
      role: "SERVICE_ADVISOR",
      minutes: 25,
      setup: "serviceCustomer",
      steps: [
        {
          key: "book",
          rule: { kind: "audit", action: "appointment.book", where: { vehicleId: "$car" }, bind: { appointment: "entityId" } },
          href: "/workshop/planner/new?vehicle=$car",
          nav: "planner",
          targets: ["appt-time", "appt-concern"],
          terms: ["appointment", "labourTime"],
        },
        {
          key: "checkIn",
          rule: { kind: "event", type: "RepairOrderOpened", where: { vehicleId: "$car" }, bind: { ro: "roId" } },
          href: "/workshop/repair-orders/new?appointment=$appointment",
          targets: ["checkin-mileage", "checkin-damages", "signature-pad"],
          terms: ["checkIn", "ro"],
        },
        { key: "labour", rule: { kind: "audit", action: "repair_order.add_labour", on: "ro" }, href: "/workshop/repair-orders/$ro", targets: ["job-1-add-labour"], terms: ["labourTime", "labourRate"] },
        { key: "parts", rule: { kind: "audit", action: "repair_order.add_part", on: "ro" }, href: "/workshop/repair-orders/$ro", targets: ["job-1-add-part"], terms: ["parts", "pmp"] },
        {
          key: "extraJob",
          rule: { kind: "audit", action: "repair_order.add_job", on: "ro", where: { isAdditional: true } },
          href: "/workshop/repair-orders/$ro",
          targets: ["add-job"],
          terms: ["additionalWork", "payer"],
        },
        { key: "approval", rule: { kind: "event", type: "JobDecided", on: "ro", where: { approved: true } }, href: "/workshop/repair-orders/$ro", targets: ["job-2-approve"] },
        {
          key: "work",
          rule: { kind: "audit", action: "repair_order.complete_job", on: "ro" },
          href: "/workshop/repair-orders/$ro",
          colleague: { script: "technicianWork", role: "TECHNICIAN" },
          terms: ["clocking", "efficiency"],
        },
        { key: "qc", rule: { kind: "audit", action: "repair_order.qc_pass", on: "ro" }, href: "/workshop/repair-orders/$ro", targets: ["qc-form"], terms: ["qualityCheck"] },
      ],
      quiz: [
        { key: "checkIn", options: ["a", "b", "c"], answer: "c" },
        { key: "labourTime", options: ["a", "b", "c"], answer: "a" },
        { key: "approval", options: ["a", "b", "c"], answer: "b" },
      ],
    },
    {
      key: "service2",
      track: "serviceAdvisor",
      role: "SERVICE_ADVISOR",
      minutes: 10,
      inheritsFrom: "service1",
      steps: [
        { key: "invoice", rule: { kind: "event", type: "RepairOrderInvoiced", where: { roId: "$ro" } }, href: "/workshop/repair-orders/$ro", targets: ["ro-pay", "invoice-form"], terms: ["invoice", "payer"] },
        { key: "payment", rule: { kind: "event", type: "PaymentRecorded", where: { customerId: "$customer", direction: "IN" } }, href: "/workshop/repair-orders/$ro", targets: ["payment-form"], terms: ["receivable"] },
        { key: "handBack", rule: { kind: "event", type: "RepairOrderClosed", where: { roId: "$ro" } }, href: "/workshop/repair-orders/$ro", targets: ["ro-hand-over"] },
        { key: "history", rule: { kind: "visit", path: "/vehicles/$car" }, href: "/vehicles/$car", resource: "vehicle" },
      ],
      quiz: [
        { key: "revenue", options: ["a", "b", "c"], answer: "b" },
        { key: "partsCost", options: ["a", "b", "c"], answer: "a" },
        { key: "history", options: ["a", "b", "c"], answer: "c" },
      ],
    },
    {
      key: "service3",
      track: "serviceAdvisor",
      role: "SERVICE_ADVISOR",
      minutes: 15,
      setup: "warrantyCar",
      steps: [
        { key: "openRo", rule: { kind: "visit", path: "/workshop/repair-orders/$ro" }, href: "/workshop/repair-orders/$ro", terms: ["warranty"] },
        {
          key: "warrantyJob",
          rule: { kind: "audit", action: "repair_order.add_job", on: "ro", where: { payer: "WARRANTY" } },
          href: "/workshop/repair-orders/$ro",
          targets: ["add-job"],
          terms: ["payer", "warranty"],
        },
        { key: "labour", rule: { kind: "audit", action: "repair_order.add_labour", on: "ro" }, href: "/workshop/repair-orders/$ro", targets: ["job-2-add-labour"], terms: ["labourRate"] },
        { key: "work", rule: { kind: "audit", action: "repair_order.complete_job", on: "ro" }, href: "/workshop/repair-orders/$ro", colleague: { script: "technicianWork", role: "TECHNICIAN" } },
        { key: "qc", rule: { kind: "audit", action: "repair_order.qc_pass", on: "ro" }, href: "/workshop/repair-orders/$ro", targets: ["qc-form"] },
        { key: "invoice", rule: { kind: "event", type: "RepairOrderInvoiced", where: { roId: "$ro" } }, href: "/workshop/repair-orders/$ro", targets: ["invoice-form"], terms: ["warrantyClaim", "receivable"] },
        { key: "claim", rule: { kind: "visit", path: "/workshop/warranty" }, href: "/workshop/warranty", nav: "warranty", resource: "workshop.warranty", terms: ["warrantyClaim"] },
      ],
      quiz: [
        { key: "payer", options: ["a", "b", "c"], answer: "a" },
        { key: "rate", options: ["a", "b", "c"], answer: "c" },
        { key: "claim", options: ["a", "b", "c"], answer: "b" },
      ],
    },
  ],
};
