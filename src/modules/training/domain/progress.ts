/**
 * Where a trainee stands in a mission, derived from what the DMS recorded (D-089). Pure: the query
 * hands in the run and the facts (domain events and audit rows written since the run started).
 *
 * Steps are taken in order. An action step completes on the first matching fact not earlier than
 * the previous action step's fact, and binds ids from it for the steps after. Reading steps (visit,
 * ack) complete when acknowledged, or when a later action step completes (the trainee went ahead).
 */
import { isReadingStep, type Mission, type Step, type StepRule, type Where } from "./curriculum";

export interface Fact {
  id: string;
  kind: "event" | "audit";
  /** Event type or audit action. */
  name: string;
  /** Epoch milliseconds. */
  at: number;
  userId: string | null;
  txId: string | null;
  /** Event aggregate id or audited entity id. */
  entityId: string;
  /** Event payload or audit `after`. */
  data: Record<string, unknown>;
}

export interface RunInput {
  startedAt: number;
  /** Records created by the setup (or inherited from the previous mission). */
  bindings: Record<string, string>;
  /** Reading steps acknowledged: step key → epoch ms. */
  acks: Record<string, number>;
  /** The signed-in user, for rules `by: "me"`. */
  userId: string | null;
}

export type StepStatus = "done" | "current" | "todo";

export interface StepProgress {
  key: string;
  status: StepStatus;
  /** When it completed (epoch ms). */
  at?: number;
  /** Transaction of the fact that completed it (behind the scenes). */
  txId?: string | null;
  /** A reading step passed because a later action step was done. */
  skipped?: boolean;
}

export interface MissionProgress {
  steps: StepProgress[];
  bindings: Record<string, string>;
  /** Index of the current step, -1 when every step is done. */
  current: number;
  done: boolean;
}

/** Facts in the order they happened; ties keep the order given (insertion order of one command). */
export function sortFacts(facts: Fact[]): Fact[] {
  return facts.map((f, i) => ({ f, i })).sort((a, b) => a.f.at - b.f.at || a.i - b.i).map((x) => x.f);
}

function valueMatches(expected: Where[string], actual: unknown, bindings: Record<string, string>): boolean | null {
  const resolve = (v: string | number | boolean) => (typeof v === "string" && v.startsWith("$") ? bindings[v.slice(1)] : v);
  const accepted = (Array.isArray(expected) ? expected : [expected]).map(resolve);
  if (accepted.some((v) => v === undefined)) return null; // a binding is not known yet
  return accepted.some((v) => v === actual || (typeof actual === "number" && String(actual) === v));
}

/** Whether a fact satisfies an action rule, given the bindings known so far. */
export function factMatches(rule: StepRule, fact: Fact, bindings: Record<string, string>, me: string | null): boolean {
  if (rule.kind === "visit" || rule.kind === "ack") return false;
  if (rule.kind === "event" && (fact.kind !== "event" || fact.name !== rule.type)) return false;
  if (rule.kind === "audit" && (fact.kind !== "audit" || fact.name !== rule.action)) return false;
  if (rule.by === "me" && (!me || fact.userId !== me)) return false;
  if (rule.on !== undefined) {
    const id = bindings[rule.on];
    if (!id || fact.entityId !== id) return false;
  }
  for (const [field, expected] of Object.entries(rule.where ?? {})) {
    if (valueMatches(expected, fact.data[field], bindings) !== true) return false;
  }
  return true;
}

function bindFrom(rule: StepRule, fact: Fact): Record<string, string> {
  if (rule.kind !== "event" && rule.kind !== "audit") return {};
  const out: Record<string, string> = {};
  for (const [name, field] of Object.entries(rule.bind ?? {})) {
    const v = field === "entityId" ? fact.entityId : fact.data[field];
    if (typeof v === "string" && v) out[name] = v;
  }
  return out;
}

export function evaluateRun(mission: Pick<Mission, "steps">, run: RunInput, facts: Fact[]): MissionProgress {
  const ordered = sortFacts(facts).filter((f) => f.at >= run.startedAt);
  const bindings = { ...run.bindings };
  const used = new Set<string>();
  const out: StepProgress[] = mission.steps.map((s) => ({ key: s.key, status: "todo" as StepStatus }));
  let cursor = run.startedAt;
  let blocked = false;

  mission.steps.forEach((step: Step, i) => {
    if (blocked) return;
    if (isReadingStep(step)) {
      const ack = run.acks[step.key];
      if (ack !== undefined) out[i] = { key: step.key, status: "done", at: ack };
      return;
    }
    const fact = ordered.find((f) => !used.has(f.id) && f.at >= cursor && factMatches(step.rule, f, bindings, run.userId));
    if (!fact) {
      blocked = true;
      return;
    }
    used.add(fact.id);
    cursor = fact.at;
    Object.assign(bindings, bindFrom(step.rule, fact));
    out[i] = { key: step.key, status: "done", at: fact.at, txId: fact.txId };
    // Reading steps before it were passed on the way.
    for (let j = i - 1; j >= 0 && out[j].status !== "done"; j--) out[j] = { key: out[j].key, status: "done", at: fact.at, skipped: true };
  });

  const current = out.findIndex((s) => s.status !== "done");
  if (current >= 0) out[current] = { ...out[current], status: "current" };
  return { steps: out, bindings, current, done: current < 0 };
}
