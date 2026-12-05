import type { Track } from "../curriculum";

/** The service manager: quality, productivity, the used cars' preparation and warranty. */
export const SERVICE_MANAGER: Track = {
  key: "serviceManager",
  roles: ["SERVICE_MANAGER"],
  missions: [
    {
      key: "workshop1",
      track: "serviceManager",
      role: "SERVICE_MANAGER",
      minutes: 10,
      setup: "qcJob",
      show: ["roNumber"],
      steps: [
        {
          key: "qc",
          rule: { kind: "audit", action: "repair_order.qc_pass", on: "ro" },
          href: "/workshop/repair-orders/$ro",
          nav: "repairOrders",
          targets: ["qc-form"],
          terms: ["qualityCheck"],
        },
        { key: "productivity", rule: { kind: "visit", path: "/workshop/productivity" }, href: "/workshop/productivity", nav: "productivity", resource: "workshop.clocking", terms: ["productivity", "efficiency"] },
        { key: "rates", rule: { kind: "visit", path: "/workshop/labour-operations" }, href: "/workshop/labour-operations", nav: "labourCatalogue", resource: "workshop.labour_catalogue", terms: ["labourTime", "labourRate"] },
      ],
      quiz: [
        { key: "qc", options: ["a", "b", "c"], answer: "a" },
        { key: "productivity", options: ["a", "b", "c"], answer: "a" },
        { key: "efficiency", options: ["a", "b", "c"], answer: "b" },
      ],
    },
    {
      key: "workshop2",
      track: "serviceManager",
      role: "SERVICE_MANAGER",
      minutes: 20,
      setup: "usedCarIntake",
      show: ["plate"],
      steps: [
        {
          key: "checkIn",
          rule: { kind: "event", type: "RepairOrderOpened", where: { vehicleId: "$car", kind: "INTERNAL" }, bind: { ro: "roId" } },
          href: "/workshop/repair-orders/new?kind=INTERNAL&vehicle=$car",
          nav: "repairOrders",
          targets: ["checkin-concern", "form-submit"],
          terms: ["internalRo"],
        },
        { key: "labour", rule: { kind: "audit", action: "repair_order.add_labour", on: "ro" }, href: "/workshop/repair-orders/$ro", targets: ["job-1-add-labour"], terms: ["labourRate"] },
        {
          key: "work",
          rule: { kind: "audit", action: "repair_order.complete_job", on: "ro" },
          href: "/workshop/repair-orders/$ro",
          targets: ["job-1-done"],
          colleague: { script: "technicianWork", role: "TECHNICIAN" },
          terms: ["clocking"],
        },
        { key: "qc", rule: { kind: "audit", action: "repair_order.qc_pass", on: "ro" }, href: "/workshop/repair-orders/$ro", targets: ["qc-form"], terms: ["qualityCheck"] },
        { key: "invoice", rule: { kind: "event", type: "RepairOrderInvoiced", on: "ro" }, href: "/workshop/repair-orders/$ro", targets: ["invoice-form"], terms: ["reconditioning", "journalEntry"] },
      ],
      quiz: [
        { key: "rate", options: ["a", "b", "c"], answer: "b" },
        { key: "cost", options: ["a", "b", "c"], answer: "a" },
        { key: "why", options: ["a", "b", "c"], answer: "c" },
      ],
    },
    {
      key: "workshop3",
      track: "serviceManager",
      role: "SERVICE_MANAGER",
      minutes: 10,
      setup: "submittedClaim",
      show: ["claimNumber"],
      steps: [
        { key: "claims", rule: { kind: "visit", path: "/workshop/warranty" }, href: "/workshop/warranty", nav: "warranty", targets: ["claim-$claimNumber"], resource: "workshop.warranty", terms: ["warrantyClaim"] },
        {
          key: "decide",
          rule: { kind: "event", type: "WarrantyClaimDecided", where: { claimId: "$claim" } },
          href: "/workshop/warranty",
          targets: ["claim-accept-$claimNumber", "claim-reject-$claimNumber"],
          terms: ["warranty"],
        },
        { key: "paid", rule: { kind: "ack" }, href: "/workshop/warranty", targets: ["remittance"], terms: ["paymentTerms"] },
      ],
      quiz: [
        { key: "who", options: ["a", "b", "c"], answer: "b" },
        { key: "rate", options: ["a", "b", "c"], answer: "a" },
        { key: "reject", options: ["a", "b", "c"], answer: "b" },
      ],
    },
  ],
};
