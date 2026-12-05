/**
 * The training curriculum as data (Phase 13, D-089): tracks per job, missions, steps.
 *
 * Every text lives in `messages/training/<locale>.json` under the same keys:
 *   tracks.<track>.{title,summary} · missions.<mission>.{title,story}
 *   steps.<mission>.<step>.{title,why,do} · quiz.<mission>.<question>.{question,<option>…,explain}
 *
 * A step ticks itself when the DMS records the action (a domain event or an audit row) or, for
 * reading steps, when the trainee opens the screen (`visit`) or clicks Next (`ack`).
 */
import type { RoleKey } from "@/modules/admin";
import type { GlossaryKey } from "./glossary";

export type TrackKey =
  | "intro"
  | "salesperson"
  | "salesManager"
  | "serviceAdvisor"
  | "technician"
  | "serviceManager"
  | "partsAdvisor"
  | "partsManager"
  | "accountant"
  | "dealerPrincipal";

/**
 * Field values a fact must carry. A string starting with `$` names a binding (a record created by
 * the mission's setup or bound by an earlier step); an array accepts any of its values.
 */
export type Where = Record<string, string | number | boolean | (string | number)[]>;

export type StepRule =
  /** A domain event; `on` is a binding the event's aggregate id must equal. */
  | { kind: "event"; type: string; on?: string; where?: Where; by?: "me"; bind?: Record<string, string> }
  /** An audit row; `on` is a binding the audited entity id must equal; `where` reads its `after`. */
  | { kind: "audit"; action: string; on?: string; where?: Where; by?: "me"; bind?: Record<string, string> }
  /** Opening a screen, `$binding`s substituted. Ticks when the panel sees that pathname. */
  | { kind: "visit"; path: string }
  /** Read and click Next. */
  | { kind: "ack" };

/** Actions a colleague can take for the trainee (scripts in `services/colleagues.ts`). */
export type ColleagueScript = "approveQuote" | "invoiceOrder" | "orderPayment" | "technicianWork";

/** Records a mission starts from (scripts in `services/scenarios.ts`). */
export type SetupScript =
  | "deliveredOrder"
  | "newCarLead"
  | "usedCarLead"
  | "serviceCustomer"
  | "warrantyCar"
  | "technicianJob"
  | "tradeCustomer"
  | "reorderPart"
  | "companyInvoice"
  | "supplierInvoice"
  | "pendingDiscount"
  | "privateSeller"
  | "builtFactoryOrder"
  | "qcJob"
  | "usedCarIntake"
  | "submittedClaim"
  | "bigDiscount";

export interface Step {
  key: string;
  rule: StepRule;
  /** "Take me there": a path with `$binding`s. */
  href?: string;
  /** data-testid values to highlight on the page, `$binding`s substituted (`suggest-order-$partNumber`). */
  targets?: string[];
  /** Menu item (key in `nav.ts`) to highlight while the trainee is elsewhere. */
  nav?: string;
  /** The screen's permission; without it the panel explains the screen instead. */
  resource?: string;
  /** A colleague's job: the panel offers to ask them. */
  colleague?: { script: ColleagueScript; role: RoleKey };
  /** For a reading step: a binding holding the transaction id whose effects to show. */
  effects?: string;
  terms?: GlossaryKey[];
}

export interface QuizQuestion {
  key: string;
  options: string[];
  answer: string;
}

export interface Mission {
  key: string;
  track: TrackKey;
  /** The job that does this mission (null: anyone). */
  role: RoleKey | null;
  minutes: number;
  setup?: SetupScript;
  /** Starts from the bindings of that mission, which must be finished first. */
  inheritsFrom?: string;
  /**
   * Bindings the step texts show as ICU arguments (`{roNumber}`): values the trainee needs to type
   * or find, such as a part number. The setup must provide them; stories only take `{name}`.
   */
  show?: string[];
  steps: Step[];
  quiz: QuizQuestion[];
}

export interface Track {
  key: TrackKey;
  /** Jobs this track is recommended for (the intro: everyone). */
  roles: RoleKey[] | "ALL";
  missions: Mission[];
}

export const isReadingStep = (step: Step) => step.rule.kind === "visit" || step.rule.kind === "ack";

/** Replace `$name` in a path by its binding; null while one is still unknown. */
export function resolvePath(path: string, bindings: Record<string, string>): string | null {
  let missing = false;
  const out = path.replace(/\$([A-Za-z]+)/g, (_, name: string) => {
    const v = bindings[name];
    if (!v) missing = true;
    return v ?? "";
  });
  return missing ? null : out;
}

/** Bindings a rule or path refers to. */
export function referencedBindings(step: Step): string[] {
  const refs = new Set<string>();
  const scan = (v: unknown) => {
    if (typeof v === "string") for (const m of v.matchAll(/\$([A-Za-z]+)/g)) refs.add(m[1]);
    else if (Array.isArray(v)) v.forEach(scan);
  };
  const r = step.rule;
  if (r.kind === "visit") scan(r.path);
  if (r.kind === "event" || r.kind === "audit") {
    if (r.on) refs.add(r.on);
    Object.values(r.where ?? {}).forEach(scan);
  }
  if (step.href) scan(step.href);
  (step.targets ?? []).forEach(scan);
  if (step.effects) refs.add(step.effects);
  return [...refs];
}

/** Bindings a step adds once done. */
export const boundBy = (step: Step): string[] => (step.rule.kind === "event" || step.rule.kind === "audit" ? Object.keys(step.rule.bind ?? {}) : []);
