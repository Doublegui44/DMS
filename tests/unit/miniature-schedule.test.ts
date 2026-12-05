import { describe, expect, it } from "vitest";
import { CLOSE_MINUTE, ENTITY_GAP, OPEN_MINUTE, WINDOWS, clockLabel, hashUnit, scheduleDay } from "@/modules/miniature/domain/schedule";
import { NO_EFFECTS, SCENE_KINDS, type Scene, type SceneKind } from "@/modules/miniature/domain/scenes";

let n = 0;
const scene = (kind: SceneKind, over: Partial<Scene> = {}): Scene => {
  const id = over.id ?? `tx${++n}`;
  return {
    id,
    txId: id,
    at: "2026-03-15T10:00:00.000Z",
    kind,
    code: "x",
    slot: "SERVICE_ADVISOR",
    actor: "a",
    helper: null,
    customer: null,
    vehicle: null,
    tradeIn: null,
    internal: false,
    roId: null,
    entity: { type: "Thing", id },
    number: null,
    amountCents: null,
    detail: null,
    effects: { ...NO_EFFECTS },
    link: null,
    minute: null,
    ...over,
  };
};

describe("miniature schedule (D-092)", () => {
  it("is deterministic and stays within opening hours", () => {
    const day = SCENE_KINDS.flatMap((k) => [scene(k), scene(k), scene(k)]);
    const a = scheduleDay(day);
    const b = scheduleDay(day);
    expect(a.map((s) => [s.id, s.minute])).toEqual(b.map((s) => [s.id, s.minute]));
    for (const s of a) {
      expect(s.minute).toBeGreaterThanOrEqual(OPEN_MINUTE);
      expect(s.minute).toBeLessThanOrEqual(CLOSE_MINUTE);
    }
    // Sorted by minute.
    expect(a.map((s) => s.minute)).toEqual([...a.map((s) => s.minute!)].sort((x, y) => x - y));
  });

  it("places a scene in the usual window of its kind", () => {
    for (let i = 0; i < 30; i++) {
      const [s] = scheduleDay([scene("CHECK_IN")]);
      const [from, to] = WINDOWS.CHECK_IN!;
      expect(s.minute).toBeGreaterThanOrEqual(from);
      expect(s.minute).toBeLessThanOrEqual(to);
    }
  });

  it("keeps the real minute of a clocking, and fits the record's earlier steps in ahead of it", () => {
    const [s] = scheduleDay([scene("CLOCK_ON", { minute: 9 * 60 + 33 })]);
    expect(s.minute).toBe(573);
    for (let i = 0; i < 20; i++) {
      const ro = { roId: `ro-${i}` };
      const out = scheduleDay([scene("CHECK_IN", ro), scene("GENERIC", ro), scene("CLOCK_ON", { ...ro, minute: 8 * 60 + 10 })]);
      expect(out.map((x) => x.kind)).toEqual(["CHECK_IN", "GENERIC", "CLOCK_ON"]);
      expect(out[2].minute).toBe(490);
    }
  });

  it("keeps the steps of one repair order in the order they happened", () => {
    const ro = { roId: "ro1" };
    const steps = (["CHECK_IN", "CLOCK_ON", "PART_TO_JOB", "CLOCK_OFF", "QC_READY", "RO_INVOICED", "RO_CLOSED"] as const).map((k) => scene(k, ro));
    // A real clock-on minute too early to leave room still comes after the check-in.
    steps[1] = { ...steps[1], minute: 481 };
    const out = scheduleDay(steps);
    const mine = out.filter((s) => s.roId === "ro1");
    expect(mine.map((s) => s.kind)).toEqual(["CHECK_IN", "CLOCK_ON", "PART_TO_JOB", "CLOCK_OFF", "QC_READY", "RO_INVOICED", "RO_CLOSED"]);
    for (let i = 1; i < mine.length; i++) expect(mine[i].minute! - mine[i - 1].minute!).toBeGreaterThanOrEqual(ENTITY_GAP);
  });

  it("ends the day at closing time, after everything else", () => {
    const out = scheduleDay([scene("DAY_END"), scene("RO_CLOSED"), scene("PERIOD_LOCK")]);
    expect(out.at(-1)).toMatchObject({ kind: "DAY_END", minute: CLOSE_MINUTE });
  });

  it("hashes to [0, 1) and labels minutes", () => {
    for (const s of ["", "a", "tx123456", "ü"]) {
      expect(hashUnit(s)).toBeGreaterThanOrEqual(0);
      expect(hashUnit(s)).toBeLessThan(1);
    }
    expect(hashUnit("abc")).toBe(hashUnit("abc"));
    expect(clockLabel(545)).toBe("09:05");
    expect(clockLabel(1140)).toBe("19:00");
  });
});
