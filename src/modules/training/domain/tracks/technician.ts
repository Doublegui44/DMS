import type { Track } from "../curriculum";

/** The technician: the job card, the clock, and the gap between time clocked and time billed. */
export const TECHNICIAN: Track = {
  key: "technician",
  roles: ["TECHNICIAN", "SERVICE_MANAGER"],
  missions: [
    {
      key: "tech1",
      track: "technician",
      role: "TECHNICIAN",
      minutes: 15,
      setup: "technicianJob",
      show: ["roNumber"],
      steps: [
        { key: "jobCard", rule: { kind: "visit", path: "/workshop/repair-orders/$ro" }, href: "/workshop/repair-orders/$ro", targets: ["job-1-lines"], resource: "workshop.repair_order", terms: ["ro", "labourTime"] },
        { key: "clockOn", rule: { kind: "audit", action: "clocking.on", on: "ro", by: "me" }, href: "/workshop/clocking", nav: "clocking", targets: ["clock-on"], terms: ["clocking"] },
        { key: "clockOff", rule: { kind: "event", type: "ClockedOff", on: "ro", by: "me" }, href: "/workshop/clocking", nav: "clocking", targets: ["clock-off"] },
        { key: "jobDone", rule: { kind: "audit", action: "repair_order.complete_job", on: "ro" }, href: "/workshop/repair-orders/$ro", targets: ["job-1-done"], terms: ["qualityCheck"] },
        { key: "productivity", rule: { kind: "visit", path: "/workshop/productivity" }, href: "/workshop/productivity", nav: "productivity", resource: "workshop.clocking", terms: ["productivity", "efficiency"] },
      ],
      quiz: [
        { key: "clocking", options: ["a", "b", "c"], answer: "b" },
        { key: "billed", options: ["a", "b", "c"], answer: "a" },
        { key: "efficiency", options: ["a", "b", "c"], answer: "c" },
      ],
    },
  ],
};
