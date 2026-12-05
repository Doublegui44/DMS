import { describe, expect, it } from "vitest";
import { evaluateRun, factMatches, sortFacts, type Fact, type RunInput } from "@/modules/training/domain/progress";
import { referencedBindings, resolvePath, type Mission, type Step } from "@/modules/training/domain/curriculum";

let n = 0;
const fact = (f: Partial<Fact> & Pick<Fact, "name" | "at">): Fact => ({
  id: `f${++n}`,
  kind: "event",
  userId: "me",
  txId: "tx1",
  entityId: "x",
  data: {},
  ...f,
});

const run = (r: Partial<RunInput> = {}): RunInput => ({ startedAt: 100, bindings: {}, acks: {}, userId: "me", ...r });

/** A small sale: open the lead (visit), quote it, approval asked, read a note, customer signs. */
const SALE: Pick<Mission, "steps"> = {
  steps: [
    { key: "open", rule: { kind: "visit", path: "/sales/leads/$lead" } },
    { key: "quote", rule: { kind: "event", type: "QuoteCreated", where: { leadId: "$lead" }, bind: { quote: "quoteId" } } },
    { key: "submit", rule: { kind: "event", type: "QuoteStatusChanged", where: { quoteId: "$quote", to: "PENDING_APPROVAL" } } },
    { key: "read", rule: { kind: "ack" } },
    { key: "signs", rule: { kind: "event", type: "SalesOrderConfirmed", where: { quoteId: "$quote" }, bind: { order: "orderId" } } },
  ],
};

describe("evaluateRun (D-089)", () => {
  it("starts on the first step, with the setup's bindings", () => {
    const p = evaluateRun(SALE, run({ bindings: { lead: "L1" } }), []);
    expect(p.current).toBe(0);
    expect(p.steps.map((s) => s.status)).toEqual(["current", "todo", "todo", "todo", "todo"]);
    expect(p.bindings).toEqual({ lead: "L1" });
    expect(p.done).toBe(false);
  });

  it("ticks action steps in order and binds ids from the facts", () => {
    const facts = [
      fact({ name: "QuoteCreated", at: 200, data: { leadId: "L1", quoteId: "Q1" }, txId: "t1" }),
      fact({ name: "QuoteStatusChanged", at: 200, data: { quoteId: "Q1", from: "DRAFT", to: "PENDING_APPROVAL" }, txId: "t1" }),
    ];
    const p = evaluateRun(SALE, run({ bindings: { lead: "L1" }, acks: { open: 150 } }), facts);
    expect(p.steps.map((s) => s.status)).toEqual(["done", "done", "done", "current", "todo"]);
    expect(p.bindings.quote).toBe("Q1");
    expect(p.steps[1].txId).toBe("t1");
    expect(p.current).toBe(3);
  });

  it("lets one command tick two steps (same instant), never one fact two steps", () => {
    const facts = [fact({ name: "QuoteCreated", at: 200, data: { leadId: "L1", quoteId: "Q1" } })];
    const twice: Pick<Mission, "steps"> = {
      steps: [
        { key: "a", rule: { kind: "event", type: "QuoteCreated" } },
        { key: "b", rule: { kind: "event", type: "QuoteCreated" } },
      ],
    };
    expect(evaluateRun(twice, run(), facts).steps.map((s) => s.status)).toEqual(["done", "current"]);
  });

  it("ignores facts from before the mission started", () => {
    const facts = [fact({ name: "QuoteCreated", at: 50, data: { leadId: "L1", quoteId: "Q0" } })];
    expect(evaluateRun(SALE, run({ bindings: { lead: "L1" } }), facts).steps[1].status).toBe("todo");
  });

  it("does not match a fact earlier than the previous step's", () => {
    const facts = [
      fact({ name: "QuoteStatusChanged", at: 150, data: { quoteId: "Q1", to: "PENDING_APPROVAL" } }),
      fact({ name: "QuoteCreated", at: 200, data: { leadId: "L1", quoteId: "Q1" } }),
    ];
    const p = evaluateRun(SALE, run({ bindings: { lead: "L1" } }), facts);
    expect(p.steps[1].status).toBe("done");
    expect(p.steps[2].status).toBe("current");
  });

  it("sorts the facts by time, keeping the order of one command", () => {
    const a = fact({ name: "A", at: 300 });
    const b = fact({ name: "B", at: 200 });
    const c = fact({ name: "C", at: 200 });
    expect(sortFacts([a, b, c]).map((f) => f.name)).toEqual(["B", "C", "A"]);
  });

  it("marks reading steps skipped when a later action is done", () => {
    const facts = [
      fact({ name: "QuoteCreated", at: 200, data: { leadId: "L1", quoteId: "Q1" } }),
      fact({ name: "QuoteStatusChanged", at: 210, data: { quoteId: "Q1", to: "PENDING_APPROVAL" } }),
      fact({ name: "SalesOrderConfirmed", at: 300, data: { quoteId: "Q1", orderId: "O1" } }),
    ];
    const p = evaluateRun(SALE, run({ bindings: { lead: "L1" } }), facts);
    expect(p.done).toBe(true);
    expect(p.current).toBe(-1);
    expect(p.steps[0]).toMatchObject({ status: "done", skipped: true });
    expect(p.steps[3]).toMatchObject({ status: "done", skipped: true });
    expect(p.bindings.order).toBe("O1");
  });

  it("keeps a reading step after the last action as current until acknowledged", () => {
    const facts = [
      fact({ name: "QuoteCreated", at: 200, data: { leadId: "L1", quoteId: "Q1" } }),
      fact({ name: "QuoteStatusChanged", at: 210, data: { quoteId: "Q1", to: "PENDING_APPROVAL" } }),
    ];
    expect(evaluateRun(SALE, run({ bindings: { lead: "L1" } }), facts).current).toBe(3);
    expect(evaluateRun(SALE, run({ bindings: { lead: "L1" }, acks: { read: 250 } }), facts).current).toBe(4);
  });

  it("does not match a rule whose binding is still unknown", () => {
    const facts = [fact({ name: "QuoteCreated", at: 200, data: { leadId: "L1", quoteId: "Q1" } })];
    expect(evaluateRun(SALE, run(), facts).steps[1].status).toBe("todo");
  });
});

describe("factMatches", () => {
  const mine: Step["rule"] = { kind: "event", type: "CustomerCreated", by: "me" };
  it("filters by the user for `by: me`", () => {
    expect(factMatches(mine, fact({ name: "CustomerCreated", at: 1 }), {}, "me")).toBe(true);
    expect(factMatches(mine, fact({ name: "CustomerCreated", at: 1, userId: "other" }), {}, "me")).toBe(false);
    expect(factMatches(mine, fact({ name: "CustomerCreated", at: 1 }), {}, null)).toBe(false);
  });

  it("checks the kind, the name and the entity for `on`", () => {
    const rule: Step["rule"] = { kind: "audit", action: "repair_order.add_labour", on: "ro" };
    expect(factMatches(rule, fact({ kind: "audit", name: "repair_order.add_labour", at: 1, entityId: "R1" }), { ro: "R1" }, "me")).toBe(true);
    expect(factMatches(rule, fact({ kind: "audit", name: "repair_order.add_labour", at: 1, entityId: "R2" }), { ro: "R1" }, "me")).toBe(false);
    expect(factMatches(rule, fact({ kind: "event", name: "repair_order.add_labour", at: 1, entityId: "R1" }), { ro: "R1" }, "me")).toBe(false);
  });

  it("accepts any value of a list and booleans in `where`", () => {
    const rule: Step["rule"] = { kind: "audit", action: "repair_order.add_job", where: { payer: ["WARRANTY", "INSURANCE"], isAdditional: true } };
    expect(factMatches(rule, fact({ kind: "audit", name: "repair_order.add_job", at: 1, data: { payer: "WARRANTY", isAdditional: true } }), {}, "me")).toBe(true);
    expect(factMatches(rule, fact({ kind: "audit", name: "repair_order.add_job", at: 1, data: { payer: "CUSTOMER", isAdditional: true } }), {}, "me")).toBe(false);
    expect(factMatches(rule, fact({ kind: "audit", name: "repair_order.add_job", at: 1, data: { payer: "WARRANTY" } }), {}, "me")).toBe(false);
  });
});

describe("paths and bindings", () => {
  it("resolves a path once every binding is known", () => {
    expect(resolvePath("/sales/orders/$order", { order: "O1" })).toBe("/sales/orders/O1");
    expect(resolvePath("/sales/leads/new?customer=$customer&interest=VN", { customer: "C1" })).toBe("/sales/leads/new?customer=C1&interest=VN");
    expect(resolvePath("/sales/orders/$order", {})).toBeNull();
  });

  it("lists the bindings a step refers to", () => {
    const step: Step = { key: "s", rule: { kind: "audit", action: "x", on: "ro", where: { vehicleId: "$car", qty: 1 } }, href: "/workshop/repair-orders/$ro", effects: "invoiceTx" };
    expect(referencedBindings(step).sort()).toEqual(["car", "invoiceTx", "ro"]);
  });
});
