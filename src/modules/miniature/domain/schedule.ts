/**
 * A time of day for each scene of a past business day (D-092). The log keeps only the business
 * date (and the real minute for clockings), so replay places each scene in the usual window of
 * its kind, with a deterministic jitter, while keeping the order of what happened to one record.
 */
import type { Scene, SceneKind } from "./scenes";

export const OPEN_MINUTE = 8 * 60;
export const CLOSE_MINUTE = 19 * 60;
/** Steps on one record (check-in, clock on, QC…) stay at least this far apart. */
export const ENTITY_GAP = 4;

const ALL_DAY: [number, number] = [510, 1080];

/** Usual window of each kind, in minutes after midnight. */
export const WINDOWS: Partial<Record<SceneKind, [number, number]>> = {
  CHECK_IN: [480, 600],
  APPOINTMENT: [480, 1080],
  CLOCK_ON: [500, 1020],
  CLOCK_OFF: [540, 1060],
  JOB_DONE: [560, 1060],
  JOB_DECIDED: [600, 960],
  PART_TO_JOB: [540, 960],
  QC_READY: [840, 1020],
  RO_INVOICED: [900, 1100],
  RO_CLOSED: [930, 1120],
  COUNTER_OPEN: [510, 1060],
  COUNTER_SALE: [520, 1080],
  WALK_IN: [600, 1080],
  QUOTE: [600, 1080],
  APPROVAL: [620, 1080],
  ORDER_SIGNED: [660, 1080],
  ORDER_INVOICED: [780, 1060],
  DELIVERY: [900, 1080],
  FACTORY_ORDER: [560, 1000],
  FACTORY_SHIPPED: [540, 720],
  TRUCK_ARRIVAL: [540, 720],
  VO_INTAKE: [600, 1020],
  VO_COST: [600, 1020],
  GOODS_IN: [540, 690],
  PO_SENT: [960, 1050],
  TRANSFER: [600, 900],
  CYCLE_COUNT: [1000, 1080],
  SUPPLIER_INVOICE: [540, 1050],
  PAYMENT_IN: [540, 1050],
  PAYMENT_OUT: [540, 1050],
  LETTERING: [540, 1050],
  JOURNAL: [540, 1050],
  WARRANTY: [600, 1000],
  PERIOD_LOCK: [1020, 1080],
};

/** A stable number in [0, 1) from a string (FNV-1a). */
export function hashUnit(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 0x1_0000_0000;
}

/** The record a scene acts on, for keeping its steps in order. */
export function entityKey(s: Scene): string {
  if (s.roId) return `ro:${s.roId}`;
  if (s.entity.type === "SalesOrder" || s.entity.type === "Quote" || s.entity.type === "Lead") return s.vehicle ? `veh:${s.vehicle.id}` : `${s.entity.type}:${s.entity.id}`;
  if (s.vehicle) return `veh:${s.vehicle.id}`;
  return `${s.entity.type}:${s.entity.id}`;
}

/**
 * Minutes for a day's scenes, given in the order the DMS wrote them. Returns them sorted by minute.
 * Known minutes are kept; the rest fall in their window; one record's steps keep their order.
 */
export function scheduleDay(scenes: Scene[]): Scene[] {
  const keys = scenes.map(entityKey);
  // A real minute anchors the steps before it on the same record: they must fit in ahead of it.
  const cap: (number | null)[] = scenes.map(() => null);
  const anchor = new Map<string, { minute: number; steps: number }>();
  for (let i = scenes.length - 1; i >= 0; i--) {
    const s = scenes[i];
    if (s.kind === "DAY_END") continue;
    const next = anchor.get(keys[i]);
    if (s.minute !== null) anchor.set(keys[i], { minute: s.minute, steps: 0 });
    else if (next) {
      cap[i] = next.minute - (next.steps + 1) * ENTITY_GAP;
      anchor.set(keys[i], { minute: next.minute, steps: next.steps + 1 });
    }
  }

  const last = new Map<string, number>();
  const placed = scenes.map((s, i) => {
    let minute: number;
    if (s.kind === "DAY_END") minute = CLOSE_MINUTE;
    else if (s.minute !== null) minute = s.minute;
    else {
      const [from, to] = WINDOWS[s.kind] ?? ALL_DAY;
      minute = Math.round(from + hashUnit(s.id) * (to - from));
      if (cap[i] !== null) minute = Math.min(minute, cap[i]!);
    }
    if (s.kind !== "DAY_END") {
      const key = keys[i];
      const prev = last.get(key);
      if (prev !== undefined && minute < prev + ENTITY_GAP) minute = prev + ENTITY_GAP;
      minute = Math.min(Math.max(minute, OPEN_MINUTE), CLOSE_MINUTE - 1);
      last.set(key, minute);
    }
    return { scene: { ...s, minute }, i };
  });
  return placed.sort((a, b) => a.scene.minute! - b.scene.minute! || a.i - b.i).map((p) => p.scene);
}

/** "09:05" for minute 545. */
export function clockLabel(minute: number): string {
  const m = Math.max(0, Math.floor(minute));
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
