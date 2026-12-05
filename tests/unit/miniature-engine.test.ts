import { describe, expect, it } from "vitest";
import { CLOSE, Director, OPEN, PLACES, homeOf, hhmm, iso, nightAt, paint, poseAt, route, totalsAt, type Snapshot } from "@/components/miniature/engine";
import { NO_EFFECTS, SCENE_KINDS, SLOTS, type CastMember, type Scene, type SceneKind } from "@/modules/miniature/domain/scenes";

const cast: CastMember[] = SLOTS.flatMap((slot) =>
  (slot === "TECHNICIAN" ? [0, 1, 2] : slot === "SALESPERSON" ? [0, 1] : [0]).map((index) => ({ id: `${slot}-${index}`, name: `${slot} ${index}`, slot, index })),
);
const snapshot: Snapshot = {
  bays: 4,
  ros: [{ roId: "ro-old", vehicle: { id: "old", label: "Megane", colour: "Bleu", stockType: "NONE" }, ready: false }],
  vn: [{ id: "vn1", label: "208", colour: "Blanc", stockType: "VN" }],
  vo: [{ id: "vo1", label: "Golf", colour: "Noir", stockType: "VO" }],
};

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
    actor: "SERVICE_ADVISOR-0",
    helper: null,
    customer: "c1",
    vehicle: null,
    tradeIn: null,
    internal: false,
    roId: null,
    entity: { type: "Thing", id },
    number: null,
    amountCents: 1000,
    detail: null,
    effects: { ...NO_EFFECTS, entries: 1, cashInCents: 1000 },
    link: null,
    minute: null,
    ...over,
  };
};

/** A busy day: one repair order through the workshop, a car sold and delivered, and one scene of every kind. */
function busyDay(): { director: Director; scenes: Scene[] } {
  const car = { id: "car1", label: "Clio", colour: "Rouge", stockType: "NONE" as const };
  const vn = snapshot.vn[0];
  const ro = { roId: "ro1", vehicle: car, entity: { type: "RepairOrder", id: "ro1" } };
  const tech = { actor: "TECHNICIAN-1", slot: "TECHNICIAN" as const };
  const scenes: Scene[] = [
    scene("CHECK_IN", { ...ro, minute: 490 }),
    scene("CLOCK_ON", { ...ro, ...tech, minute: 500 }),
    scene("PART_TO_JOB", { ...ro, ...tech, helper: "PARTS_ADVISOR-0", minute: 520 }),
    scene("CLOCK_OFF", { ...ro, ...tech, detail: "150", minute: 600 }),
    scene("QC_READY", { ...ro, actor: "SERVICE_MANAGER-0", slot: "SERVICE_MANAGER", minute: 620 }),
    scene("RO_INVOICED", { ...ro, minute: 900, effects: { ...NO_EFFECTS, rosInvoiced: 1, invoices: 1, entries: 2, cashInCents: 15_000 } }),
    scene("RO_CLOSED", { ...ro, minute: 905 }),
    scene("ORDER_SIGNED", { vehicle: vn, actor: "SALESPERSON-1", slot: "SALESPERSON", minute: 700, effects: { ...NO_EFFECTS, carsSold: 1 } }),
    scene("DELIVERY", { vehicle: vn, actor: "SALESPERSON-1", slot: "SALESPERSON", minute: 950, effects: { ...NO_EFFECTS, carsDelivered: 1 } }),
    ...SCENE_KINDS.filter((k) => k !== "DAY_END").map((k, i) => scene(k, { minute: 540 + i * 12 })),
    scene("DAY_END", { minute: CLOSE, actor: "" }),
  ];
  const director = new Director(cast, snapshot, OPEN);
  for (const s of scenes) director.add(s, s.minute!);
  return { director, scenes };
}

describe("miniature engine (D-092)", () => {
  it("projects tiles onto a 2:1 isometric grid", () => {
    expect(iso(0, 0)).toEqual({ sx: 0, sy: 0 });
    expect(iso(1, 0)).toEqual({ sx: 16, sy: 8 });
    expect(iso(0, 1)).toEqual({ sx: -16, sy: 8 });
    expect(iso(0, 0, 1)).toEqual({ sx: 0, sy: -16 });
  });

  it("routes from one place to another through shared waypoints", () => {
    const places = [PLACES.advisorSeat, PLACES.accountant, PLACES.managerSeat, PLACES.counterGuest, PLACES.techHome(2), PLACES.deskSeat(1), homeOf("CUSTOMER", 0)];
    for (const a of places) {
      for (const b of places) {
        const path = route(a, b);
        expect(path[0]).toEqual(a.pt);
        expect(path.at(-1)).toEqual(b.pt);
        for (let i = 1; i < path.length; i++) expect(path[i]).not.toEqual(path[i - 1]);
      }
    }
    expect(route(PLACES.accountant, PLACES.accountant)).toEqual([PLACES.accountant.pt]);
  });

  it("gives every job a home on the plot", () => {
    for (const slot of SLOTS) {
      const { pt } = homeOf(slot, 0);
      expect(pt.x).toBeGreaterThanOrEqual(-8);
      expect(pt.x).toBeLessThanOrEqual(36);
      expect(pt.y).toBeGreaterThanOrEqual(-1);
      expect(pt.y).toBeLessThanOrEqual(18);
    }
  });

  it("acts every scene once, and adds up its effects on the billboards", () => {
    const { director, scenes } = busyDay();
    expect(director.acts).toHaveLength(scenes.length);
    expect(new Set(director.acts.map((a) => a.scene.id)).size).toBe(scenes.length);
    const total = totalsAt(director.acts, Infinity);
    const sum = (k: keyof typeof total) => scenes.reduce((s, x) => s + x.effects[k], 0);
    for (const k of Object.keys(total) as (keyof typeof total)[]) expect(total[k], k).toBe(sum(k));
    expect(totalsAt(director.acts, OPEN - 1).entries).toBe(0);
    for (const a of director.acts) if (a.scene.minute !== null) expect(a.t).toBeGreaterThanOrEqual(a.scene.minute);
  });

  it("never has anyone in two places: moves follow on, and each starts where the last ended", () => {
    const { director } = busyDay();
    for (const [id, segs] of director.segs) {
      for (let i = 1; i < segs.length; i++) {
        expect(segs[i].t0, id).toBeGreaterThanOrEqual(segs[i - 1].t1 - 1e-9);
        const end = segs[i - 1].path.at(-1)!;
        expect(segs[i].path[0].x, id).toBeCloseTo(end.x, 6);
        expect(segs[i].path[0].y, id).toBeCloseTo(end.y, 6);
      }
      for (const s of segs) expect(s.t1).toBeGreaterThanOrEqual(s.t0);
    }
  });

  it("places sprites at the end of their moves", () => {
    const { director } = busyDay();
    for (const [id, segs] of director.segs) {
      const sprite = director.sprites.get(id)!;
      for (const s of segs) {
        if (s.t1 > sprite.died) continue;
        const pose = poseAt(sprite, segs, s.t1 + 1e-6);
        if (!pose) continue;
        const end = segs.filter((x) => x.t0 <= s.t1 + 1e-6).at(-1)!;
        if (end.t1 > s.t1 + 1e-6) continue; // a later move already started
        expect(pose.x).toBeCloseTo(end.path.at(-1)!.x, 6);
        expect(pose.y).toBeCloseTo(end.path.at(-1)!.y, 6);
      }
    }
  });

  it("puts the staff on stage with test ids, and the snapshot's cars in the lots and bays", () => {
    const director = new Director(cast, snapshot, OPEN);
    const testIds = [...director.sprites.values()].map((s) => s.testId).filter(Boolean);
    expect(testIds).toContain("figure-technician-2");
    expect(testIds).toContain("figure-salesperson-1");
    expect(director.sprites.has("car:vn1")).toBe(true);
    expect(director.sprites.has("car:vo1")).toBe(true);
    expect(director.sprites.has("car:old")).toBe(true);
    expect(poseAt(director.sprites.get("TECHNICIAN-0")!, director.segs.get("TECHNICIAN-0")!, OPEN)).toMatchObject(homeOf("TECHNICIAN", 0).pt);
  });

  it("brings night after the day ends", () => {
    const { director } = busyDay();
    expect(director.nights).toHaveLength(1);
    expect(nightAt(12 * 60, director.nights, true)).toBe(0);
    expect(nightAt(CLOSE + 20, director.nights, true)).toBe(1);
    const [a, b] = director.nights[0];
    expect(nightAt((a + b) / 2, director.nights, false)).toBe(1);
    expect(nightAt(a - 1, director.nights, false)).toBe(0);
  });

  it("paints cars from their colour name and formats the clock", () => {
    expect(paint("Blanc Nacré", "x")).toBe("#f2f2ee");
    expect(paint("Rouge Elixir", "x")).toBe("#c62f2f");
    expect(paint(null, "seed")).toBe(paint(null, "seed"));
    expect(hhmm(OPEN)).toBe("08:00");
  });
});
