/**
 * The diorama's director (D-092). Pure and framework-free: it lays out the plot, routes figures
 * and cars along walkways and drives, and turns each scene into timed moves, flying props and
 * speech bubbles. Time is in simulated minutes (480 = 08:00); `poseAt` reads any instant, so the
 * replay scrubber can jump anywhere. Only types come from the module: no server code reaches the client.
 */
import type { CastMember, Scene, SceneEffects, SceneVehicle, Slot } from "@/modules/miniature";

export type Pt = { x: number; y: number };

export const OPEN = 480;
export const CLOSE = 1140;

// ── Projection ────────────────────────────────────────────────────────────────────────────────
/** Half a tile in screen units (tiles are 2:1 diamonds). */
export const HW = 16;
export const HH = 8;
/** Screen units per tile of height. */
export const ZU = 16;

export function iso(x: number, y: number, z = 0): { sx: number; sy: number } {
  return { sx: (x - y) * HW, sy: (x + y) * HH - z * ZU };
}

// ── Layout (tiles: x to the right-down, y to the left-down; the road runs along the front) ──────
export const WALK_Y = 13.9;
const APRON_Y = 13.0;
const ROAD_IN_Y = 16.0;
const ROAD_OUT_Y = 17.2;
const ROAD_START = -7;
const ROAD_END = 35;

export const ZONES = {
  lots: { x0: 0, y0: 0, x1: 6.6, y1: 12.4 },
  backOffice: { x0: 7, y0: 0, x1: 13.4, y1: 3.2 },
  showroom: { x0: 7, y0: 3.4, x1: 13.4, y1: 10.2 },
  delivery: { x0: 10.7, y0: 10.5, x1: 13.4, y1: 12.4 },
  partsStore: { x0: 13.8, y0: 0, x1: 18.2, y1: 6.0 },
  hall: { x0: 13.8, y0: 6.2, x1: 18.2, y1: 12.4 },
  workshop: { x0: 18.6, y0: 0, x1: 28, y1: 12.4 },
} as const;
export type ZoneKey = keyof typeof ZONES;

const LOT_AISLE_X = 3.3;
const LOT_LEFT_X = 1.35;
const LOT_RIGHT_X = 5.25;
export const VN_SLOTS: Pt[] = [0.9, 2.1, 3.3, 4.5, 5.7].flatMap((y) => [{ x: LOT_LEFT_X, y }, { x: LOT_RIGHT_X, y }]);
export const VO_SLOTS: Pt[] = [6.9, 8.1, 9.3, 10.5, 11.7].flatMap((y) => [{ x: LOT_LEFT_X, y }, { x: LOT_RIGHT_X, y }]);
export const BAY_X = [19.9, 22.2, 24.5, 26.8];
export const BAY_Y = 3.6;
const READY_A: Pt[] = BAY_X.map((x) => ({ x, y: 9.6 }));
const READY_B: Pt[] = [18.95, 21.05, 23.35, 25.65].map((x) => ({ x, y: 11.55 }));
export const DESK_X = [8.4, 10.3, 12.2];
export const DESK_Y = 7.0;
const DROP_OFF: Pt = { x: 17.0, y: 13.05 };
const GOODS_IN: Pt = { x: 14.6, y: 13.05 };
const TRUCK_STOP: Pt = { x: LOT_AISLE_X + 1.2, y: 13.3 };
export const DELIVERY_CAR: Pt = { x: 12.0, y: 11.45 };

// People move between rooms through hubs and doors; each place lists its way out to the walkway.
const P = (x: number, y: number): Pt => ({ x, y });
const SHOWROOM_HUB = P(10.2, 8.6);
const SHOWROOM_DOOR = P(9.0, 10.2);
const BACK_HUB = P(10.2, 2.2);
const BACK_DOOR = P(10.2, 3.3);
const HALL_HUB = P(16.0, 10.6);
const HALL_DOOR = P(16.0, 12.4);
const COUNTER_GAP = P(17.85, 6.1);
const PARTS_HUB = P(16.9, 5.35);
const SHOP_DOOR = P(18.4, 7.6);
const SHOP_HUB = P(22.5, 6.4);
const walkway = (x: number) => P(x, WALK_Y);

const SHOWROOM_WAY = [SHOWROOM_HUB, SHOWROOM_DOOR, walkway(SHOWROOM_DOOR.x)];
const BACK_WAY = [BACK_HUB, BACK_DOOR, ...SHOWROOM_WAY];
const HALL_WAY = [HALL_HUB, HALL_DOOR, walkway(HALL_DOOR.x)];
const PARTS_WAY = [PARTS_HUB, COUNTER_GAP, ...HALL_WAY];
const SHOP_WAY = [SHOP_HUB, SHOP_DOOR, ...HALL_WAY];

export interface Place {
  pt: Pt;
  /** Points from the place out to the walkway (people) or the apron (cars). */
  way: Pt[];
}
const place = (pt: Pt, way: Pt[]): Place => ({ pt, way });

export const PLACES = {
  deskSeat: (i: number) => place(P(DESK_X[i % 3], DESK_Y - 0.6), SHOWROOM_WAY),
  deskGuest: (i: number) => place(P(DESK_X[i % 3], DESK_Y + 0.65), SHOWROOM_WAY),
  deskSide: (i: number) => place(P(DESK_X[i % 3] + 0.7, DESK_Y - 0.1), SHOWROOM_WAY),
  managerSeat: place(P(12.0, 3.95), SHOWROOM_WAY),
  managerGuest: place(P(12.0, 5.05), SHOWROOM_WAY),
  accountant: place(P(8.6, 0.95), BACK_WAY),
  principal: place(P(11.8, 0.95), BACK_WAY),
  binder: place(P(7.6, 1.6), BACK_WAY),
  advisorSeat: place(P(15.0, 8.45), HALL_WAY),
  advisorGuest: place(P(15.0, 9.65), HALL_WAY),
  serviceManagerSeat: place(P(17.2, 8.05), HALL_WAY),
  counterStaff: (i: number) => place(P(15.2 + i * 1.1, 5.3), PARTS_WAY),
  counterGuest: place(P(15.4, 6.8), HALL_WAY),
  shelves: place(P(16.0, 3.2), [P(16.0, 4.4), ...PARTS_WAY]),
  techHome: (i: number) => place(P(BAY_X[i % 4] + 0.9, 1.9), [P(BAY_X[i % 4] + 0.9, 6.4), ...SHOP_WAY]),
  techWork: (bay: number) => place(P(BAY_X[bay] + 0.85, 4.8), [P(BAY_X[bay] + 0.85, 6.4), ...SHOP_WAY]),
  qcSpot: (bay: number) => place(P(BAY_X[bay] - 0.85, 4.8), [P(BAY_X[bay] - 0.85, 6.4), ...SHOP_WAY]),
  lotView: place(P(6.85, 9.6), [walkway(6.85)]),
  deliveryGuest: place(P(11.3, 12.25), [walkway(11.3)]),
  deliveryStaff: place(P(12.9, 12.25), [walkway(12.9)]),
  dropOffDoor: place(P(DROP_OFF.x, 13.55), [walkway(DROP_OFF.x)]),
  goodsIn: place(P(GOODS_IN.x + 0.2, 13.6), [walkway(GOODS_IN.x + 0.2)]),
  carSide: (pt: Pt) => place(P(pt.x - 0.75, pt.y + 0.3), [P(pt.x - 0.75, APRON_Y - 0.4), walkway(pt.x - 0.75)]),
  showroomGuest: place(P(10.2, 9.3), SHOWROOM_WAY),
};

/** Where each job's figure stands when idle. */
export function homeOf(slot: Slot | "CUSTOMER", index: number): Place {
  switch (slot) {
    case "SALESPERSON":
      return PLACES.deskSeat(index);
    case "SALES_MANAGER":
      return PLACES.managerSeat;
    case "SERVICE_ADVISOR":
      return PLACES.advisorSeat;
    case "SERVICE_MANAGER":
      return PLACES.serviceManagerSeat;
    case "TECHNICIAN":
      return PLACES.techHome(index);
    case "PARTS_ADVISOR":
      return PLACES.counterStaff(0);
    case "PARTS_MANAGER":
      return PLACES.counterStaff(1);
    case "ACCOUNTANT":
      return PLACES.accountant;
    case "DEALER_PRINCIPAL":
      return PLACES.principal;
    default:
      return place(walkway(-1.5), []);
  }
}

const key = (p: Pt) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`;

/**
 * A walking route between two places: out through the first room they share (hub or door), or
 * out to the walkway and along it. Consecutive duplicates are dropped.
 */
export function route(from: Place, to: Place): Pt[] {
  const a = [from.pt, ...from.way];
  const b = [to.pt, ...to.way];
  const inB = new Map(b.map((p, j) => [key(p), j]));
  let path: Pt[] = [];
  for (let i = 0; i < a.length; i++) {
    const j = inB.get(key(a[i]));
    if (j !== undefined) {
      path = [...a.slice(0, i + 1), ...b.slice(0, j).reverse()];
      break;
    }
  }
  if (!path.length) path = [...a, ...b.slice().reverse()];
  return dedupe(path);
}

function dedupe(path: Pt[]): Pt[] {
  return path.filter((p, i) => i === 0 || key(p) !== key(path[i - 1]));
}

/** Cars: from a parking place out to the apron, or in from the road. */
const carWay = (pt: Pt, via?: Pt[]): Pt[] => [...(via ?? []), P(via?.length ? via[via.length - 1].x : pt.x, APRON_Y)];

export function carRoute(from: Pt | "road", to: Pt | "road", fromVia?: Pt[], toVia?: Pt[]): Pt[] {
  const out: Pt[] = [];
  if (from === "road") {
    const gate = to === "road" ? P(ROAD_START, ROAD_IN_Y) : carWay(to, toVia).at(-1)!;
    out.push(P(ROAD_START, ROAD_IN_Y), P(gate.x, ROAD_IN_Y));
  } else out.push(from, ...carWay(from, fromVia));
  if (to === "road") {
    const last = out[out.length - 1];
    out.push(P(last.x, ROAD_OUT_Y), P(ROAD_END, ROAD_OUT_Y));
  } else {
    const way = carWay(to, toVia);
    out.push(...way.slice().reverse(), to);
  }
  return dedupe(out);
}

const lotVia = (pt: Pt) => [P(LOT_AISLE_X, pt.y)];

export function pathLength(path: Pt[]): number {
  let l = 0;
  for (let i = 1; i < path.length; i++) l += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  return l;
}

// ── Plan ────────────────────────────────────────────────────────────────────────────────────────
export type SpriteKind = "person" | "car" | "van" | "truck" | "box" | "paper" | "coin" | "plane" | "lock" | "tag";

export interface Sprite {
  id: string;
  kind: SpriteKind;
  colour: string;
  /** Staff slot, "CUSTOMER", or the car's label. */
  role: Slot | "CUSTOMER" | null;
  name: string | null;
  label: string | null;
  at0: Pt;
  z0: number;
  born: number;
  died: number;
  testId?: string;
}

export interface Seg {
  t0: number;
  t1: number;
  path: Pt[];
  len: number;
  /** Height above the ground (a car riding on the transporter). */
  z: number;
  /** Peak height of a thrown prop's arc. */
  arc: number;
}

export interface Bubble {
  id: string;
  sprite: string;
  t0: number;
  t1: number;
  scene: Scene;
  /** Overrides the scene's own text (approval outcome, transfer target…). */
  text?: string;
  tone: "info" | "money" | "ok" | "warn";
}

export interface Act {
  t: number;
  scene: Scene;
}

export interface Pose {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  moving: boolean;
}

export const SPEED = { person: 2.6, car: 6, truck: 4.5 };
const FLIGHT = 1.4;

const CUSTOMER_COLOURS = ["#e76f51", "#2a9d8f", "#e9c46a", "#8ab17d", "#b5838d", "#6d597a", "#f4a261", "#4d908e", "#c06c84", "#5e81ac"];
/** Each job's colour, one hue per department and a deeper one for its manager; mid-tones that read on the white model and on the dark one. */
export const ROLE_COLOURS: Record<Slot | "CUSTOMER", string> = {
  SALESPERSON: "#2f6fdb",
  SALES_MANAGER: "#4a52c9",
  SERVICE_ADVISOR: "#12a08a",
  SERVICE_MANAGER: "#3d8f45",
  TECHNICIAN: "#ee7d1a",
  PARTS_ADVISOR: "#c4922c",
  PARTS_MANAGER: "#a9692a",
  ACCOUNTANT: "#8b55c4",
  DEALER_PRINCIPAL: "#c2405f",
  CUSTOMER: "#e76f51",
};

/** A vehicle's paint from its colour name, in French or English; unknown names get a stable pick. */
export function paint(colour: string | null, seed: string): string {
  const c = (colour ?? "").toLowerCase();
  const table: [RegExp, string][] = [
    [/blanc|white|glacier|nacr/, "#f2f2ee"],
    [/noir|black|perla/, "#26282c"],
    [/argent|silver|platin/, "#c3c7cc"],
    [/gris|grey|gray|artense|cassiop/, "#8a9099"],
    [/bleu|blue|iron|vertigo/, "#2f6db5"],
    [/rouge|red|elixir|flamme/, "#c62f2f"],
    [/vert|green/, "#3f8f4f"],
    [/orange/, "#ee7a28"],
    [/jaune|yellow/, "#f2c230"],
    [/marron|brown|beige/, "#8d6a4a"],
  ];
  for (const [re, hex] of table) if (re.test(c)) return hex;
  return CUSTOMER_COLOURS[Math.floor(unit(seed) * CUSTOMER_COLOURS.length)];
}

function unit(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 0x1_0000_0000;
}

export interface Snapshot {
  bays: number;
  ros: { roId: string; vehicle: SceneVehicle; ready: boolean }[];
  vn: SceneVehicle[];
  vo: SceneVehicle[];
}

type CarSpot = { kind: "vn" | "vo" | "bay" | "readyA" | "readyB" | "delivery" | "dropOff"; i: number };

/**
 * Builds the timeline scene by scene. Each figure and car is booked until it is free, so nobody
 * is in two places; a scene starts at its minute or when its actor is free, whichever is later.
 */
export class Director {
  readonly sprites = new Map<string, Sprite>();
  readonly segs = new Map<string, Seg[]>();
  readonly bubbles: Bubble[] = [];
  readonly acts: Act[] = [];
  /** [start, end] of each night (after the day-end). */
  readonly nights: [number, number][] = [];
  /** Workshop activity: sparks over a bay while a technician is clocked on. */
  readonly work: { bay: number; t0: number; t1: number }[] = [];
  lastT: number;

  private pos = new Map<string, Pt>();
  private busy = new Map<string, number>();
  private castById = new Map<string, CastMember>();
  private carAt = new Map<string, CarSpot>();
  private spots: Record<CarSpot["kind"], (string | null)[]>;
  private roCar = new Map<string, string>();
  private techOn = new Map<string, string>();
  private openWork = new Map<string, number>();
  private seq = 0;
  /** When the check-in drop-off is next free. */
  private dropOffFree = -Infinity;

  constructor(
    private readonly cast: CastMember[],
    snapshot: Snapshot,
    private readonly start: number,
  ) {
    this.lastT = start;
    this.spots = {
      vn: VN_SLOTS.map(() => null),
      vo: VO_SLOTS.map(() => null),
      bay: BAY_X.slice(0, Math.max(1, Math.min(4, snapshot.bays || 4))).map(() => null),
      readyA: READY_A.map(() => null),
      readyB: READY_B.map(() => null),
      delivery: [null],
      dropOff: [null],
    };
    for (const c of cast) {
      this.castById.set(c.id, c);
      this.addPerson(c.id, c.slot, c.name, homeOf(c.slot, c.index).pt, -Infinity, `figure-${c.slot.toLowerCase()}-${c.index}`);
    }
    // Leave room in each lot for the day's arrivals.
    snapshot.vn.slice(0, VN_SLOTS.length - 2).forEach((v) => this.parkNew(v, "vn"));
    snapshot.vo.slice(0, VO_SLOTS.length - 2).forEach((v) => this.parkNew(v, "vo"));
    for (const r of snapshot.ros) {
      const spot = r.ready ? this.freeSpot("readyA") ?? this.freeSpot("readyB") : this.freeSpot("bay") ?? this.freeSpot("readyB");
      if (spot) {
        const id = this.addCar(r.vehicle, this.spotPt(spot), -Infinity);
        this.occupy(id, spot);
        this.roCar.set(r.roId, id);
      }
    }
  }

  // ── sprites ──
  private addPerson(id: string, role: Slot | "CUSTOMER", name: string | null, at: Pt, born: number, testId?: string) {
    const colour = role === "CUSTOMER" ? CUSTOMER_COLOURS[Math.floor(unit(id) * CUSTOMER_COLOURS.length)] : ROLE_COLOURS[role];
    this.sprites.set(id, { id, kind: "person", colour, role, name, label: null, at0: at, z0: 0, born, died: Infinity, testId });
    this.segs.set(id, []);
    this.pos.set(id, at);
  }

  private addCar(v: SceneVehicle, at: Pt, born: number): string {
    const id = `car:${v.id}`;
    if (!this.sprites.has(id)) {
      this.sprites.set(id, { id, kind: "car", colour: paint(v.colour, v.id), role: null, name: null, label: v.label, at0: at, z0: 0, born, died: Infinity });
      this.segs.set(id, []);
      this.pos.set(id, at);
    } else {
      const s = this.sprites.get(id)!;
      if (s.died !== Infinity) {
        // Back on site (a customer's car returning): a fresh appearance.
        s.born = born;
        s.died = Infinity;
        s.at0 = at;
        this.segs.set(id, []);
        this.pos.set(id, at);
      }
    }
    return id;
  }

  private addProp(kind: SpriteKind, colour: string, from: Pt, born: number, z0 = 0.6): string {
    const id = `${kind}:${++this.seq}`;
    this.sprites.set(id, { id, kind, colour, role: null, name: null, label: null, at0: from, z0, born, died: Infinity });
    this.segs.set(id, []);
    this.pos.set(id, from);
    return id;
  }

  private ensureFigure(id: string, slot: Slot): string {
    if (this.sprites.has(id)) return id;
    const index = this.cast.filter((c) => c.slot === slot).length;
    this.castById.set(id, { id, name: "", slot, index });
    this.addPerson(id, slot, null, homeOf(slot, index).pt, -Infinity);
    return id;
  }

  private home(id: string): Place {
    const c = this.castById.get(id);
    return c ? homeOf(c.slot, c.index) : homeOf("CUSTOMER", 0);
  }

  /** The place a figure stands at now, for routing (its home's way when it is in its room). */
  private known = new Map<string, Place>();
  private placeOf(id: string, fallback: Place): Place {
    const p = this.pos.get(id)!;
    const near = (q: Place) => Math.hypot(q.pt.x - p.x, q.pt.y - p.y) < 0.05;
    if (near(fallback)) return fallback;
    const home = this.home(id);
    if (near(home)) return home;
    return this.known.get(key(p)) ?? place(p, [walkway(p.x)]);
  }

  private lastEnd(id: string): number {
    const s = this.segs.get(id);
    return s && s.length ? s[s.length - 1].t1 : -Infinity;
  }

  private push(id: string, path: Pt[], t: number, speed: number, z = 0, arc = 0, duration?: number): number {
    const from = this.pos.get(id)!;
    const full = dedupe([from, ...path]);
    const t0 = Math.max(t, this.lastEnd(id));
    if (full.length < 2) return t0;
    const len = pathLength(full);
    const t1 = t0 + (duration ?? len / speed);
    this.segs.get(id)!.push({ t0, t1, path: full, len, z, arc });
    this.pos.set(id, full[full.length - 1]);
    this.lastT = Math.max(this.lastT, t1);
    return t1;
  }

  /** Walk a figure to a place; returns the arrival time. */
  walk(id: string, to: Place, t: number): number {
    this.known.set(key(to.pt), to);
    const from = this.placeOf(id, to);
    return this.push(id, route(from, to).slice(1), t, SPEED.person);
  }

  private customerIn(sceneId: string, customer: string | null, to: Place, t: number, from: Pt = walkway(unit(sceneId) < 0.5 ? -1.5 : 29.5)): { id: string; arrive: number } {
    const id = `cust:${sceneId}:${++this.seq}`;
    this.addPerson(id, "CUSTOMER", null, from, t);
    this.sprites.get(id)!.colour = CUSTOMER_COLOURS[Math.floor(unit(customer ?? id) * CUSTOMER_COLOURS.length)];
    this.known.set(key(from), place(from, [walkway(from.x)]));
    return { id, arrive: this.walk(id, to, t) };
  }

  private customerOut(id: string, t: number): number {
    const p = this.pos.get(id)!;
    const edge = walkway(p.x < 14 ? -1.5 : 29.5);
    const end = this.walk(id, place(edge, []), t);
    this.sprites.get(id)!.died = end;
    return end;
  }

  private vanish(id: string, t: number) {
    const s = this.sprites.get(id);
    if (s) s.died = Math.max(t, this.lastEnd(id));
  }

  private fly(kind: SpriteKind, colour: string, from: Pt, to: Pt, t: number, z0 = 0.6): number {
    const id = this.addProp(kind, colour, from, t, z0);
    const end = this.push(id, [to], t, 1, z0, 1.6, FLIGHT);
    this.sprites.get(id)!.died = end + 0.2;
    return end;
  }

  private say(sprite: string, scene: Scene, t0: number, dur: number, tone: Bubble["tone"] = "info", text?: string) {
    this.bubbles.push({ id: `${scene.id}:${this.bubbles.length}`, sprite, t0, t1: t0 + dur, scene, tone, text });
    this.lastT = Math.max(this.lastT, t0 + dur);
  }

  private act(scene: Scene, t: number) {
    this.acts.push({ t, scene });
  }

  // ── cars ──
  private spotPt(s: CarSpot): Pt {
    switch (s.kind) {
      case "vn":
        return VN_SLOTS[s.i];
      case "vo":
        return VO_SLOTS[s.i];
      case "bay":
        return { x: BAY_X[s.i], y: BAY_Y };
      case "readyA":
        return READY_A[s.i];
      case "readyB":
        return READY_B[s.i];
      case "delivery":
        return DELIVERY_CAR;
      case "dropOff":
        return DROP_OFF;
    }
  }
  private spotVia(s: CarSpot): Pt[] | undefined {
    return s.kind === "vn" || s.kind === "vo" ? lotVia(this.spotPt(s)) : undefined;
  }
  private freeSpot(kind: CarSpot["kind"], prefer?: number): CarSpot | null {
    const list = this.spots[kind];
    if (prefer !== undefined && prefer < list.length && list[prefer] === null) return { kind, i: prefer };
    const i = list.findIndex((x) => x === null);
    return i < 0 ? null : { kind, i };
  }
  private occupy(car: string, s: CarSpot) {
    this.release(car);
    this.spots[s.kind][s.i] = car;
    this.carAt.set(car, s);
  }
  private release(car: string) {
    const s = this.carAt.get(car);
    if (s) this.spots[s.kind][s.i] = null;
    this.carAt.delete(car);
  }
  private parkNew(v: SceneVehicle, kind: "vn" | "vo") {
    const s = this.freeSpot(kind);
    if (!s) return;
    const id = this.addCar(v, this.spotPt(s), -Infinity);
    this.occupy(id, s);
  }
  private onSite(v: SceneVehicle | null): string | null {
    if (!v) return null;
    const id = `car:${v.id}`;
    return this.carAt.has(id) ? id : null;
  }

  /** Drive a car (on site, or in from the road) to a spot; returns the arrival time. */
  private drive(v: SceneVehicle, to: CarSpot, t: number): { car: string; arrive: number } {
    const id = `car:${v.id}`;
    const from = this.carAt.get(id);
    const toPt = this.spotPt(to);
    let path: Pt[];
    if (from) path = carRoute(this.spotPt(from), toPt, this.spotVia(from), this.spotVia(to));
    else {
      this.addCar(v, carRoute("road", toPt)[0], t);
      path = carRoute("road", toPt, undefined, this.spotVia(to));
    }
    this.occupy(id, to);
    const t0 = Math.max(t, this.busy.get(id) ?? -Infinity);
    const arrive = this.push(id, path.slice(1), t0, SPEED.car);
    this.busy.set(id, arrive);
    return { car: id, arrive };
  }

  private driveAway(car: string, t: number): number {
    const from = this.carAt.get(car);
    const p = this.pos.get(car)!;
    const path = carRoute(from ? this.spotPt(from) : p, "road", from ? this.spotVia(from) : undefined);
    this.release(car);
    const t0 = Math.max(t, this.busy.get(car) ?? -Infinity);
    const end = this.push(car, path.slice(1), t0, SPEED.car);
    this.vanish(car, end);
    return end;
  }

  /** A car that appears where it is needed when the log never showed it arrive. */
  private materialise(v: SceneVehicle, s: CarSpot, t: number): string {
    const id = this.addCar(v, this.spotPt(s), t);
    const sprite = this.sprites.get(id)!;
    if (sprite.born === -Infinity || this.segs.get(id)!.length === 0) {
      sprite.born = Math.min(sprite.born, t);
      sprite.at0 = this.spotPt(s);
      this.pos.set(id, this.spotPt(s));
    }
    this.occupy(id, s);
    return id;
  }

  private bayOf(roId: string | null): number | null {
    if (!roId) return null;
    const car = this.roCar.get(roId);
    const s = car ? this.carAt.get(car) : undefined;
    return s?.kind === "bay" ? s.i : null;
  }

  /** The RO's car in a bay, bringing it in (or conjuring it) when it is not there yet. */
  private carInBay(scene: Scene, t: number): { bay: number | null; ready: number } {
    const roId = scene.roId;
    const current = this.bayOf(roId);
    // The car may still be on its way from the drop-off: the technician waits for it at the bay.
    if (current !== null) return { bay: current, ready: Math.max(t, this.busy.get(this.roCar.get(roId!)!) ?? t) };
    if (!roId || !scene.vehicle) return { bay: null, ready: t };
    const free = this.freeSpot("bay");
    if (!free) return { bay: null, ready: t };
    const car = `car:${scene.vehicle.id}`;
    if (this.carAt.has(car)) {
      const { arrive } = this.drive(scene.vehicle, free, t);
      this.roCar.set(roId, car);
      return { bay: free.i, ready: arrive };
    }
    this.materialise(scene.vehicle, free, t);
    this.roCar.set(roId, car);
    return { bay: free.i, ready: t };
  }

  // ── staff helpers ──
  private startOf(at: number, ...figures: string[]): number {
    return Math.max(at, ...figures.map((f) => this.busy.get(f) ?? -Infinity), ...figures.map((f) => this.lastEnd(f)));
  }
  private done(figure: string, t: number) {
    this.busy.set(figure, Math.max(t, this.busy.get(figure) ?? -Infinity));
  }
  private goHome(figure: string, t: number): number {
    const end = this.walk(figure, this.home(figure), t);
    this.done(figure, t);
    return end;
  }
  private closeWork(tech: string, t: number) {
    const open = this.openWork.get(tech);
    if (open === undefined) return;
    this.work[open].t1 = Math.max(t, this.work[open].t0 + 1);
    this.openWork.delete(tech);
  }
  private deskOf(figure: string): number {
    const c = this.castById.get(figure);
    return c && c.slot === "SALESPERSON" ? c.index : 0;
  }
  /** Where a figure receives a customer at their own desk. */
  private guestSpot(figure: string): Place {
    const c = this.castById.get(figure);
    switch (c?.slot) {
      case "SALESPERSON":
        return PLACES.deskGuest(c.index);
      case "SALES_MANAGER":
        return PLACES.managerGuest;
      case "SERVICE_ADVISOR":
      case "SERVICE_MANAGER":
        return PLACES.advisorGuest;
      case "PARTS_ADVISOR":
      case "PARTS_MANAGER":
        return PLACES.counterGuest;
      default:
        return PLACES.showroomGuest;
    }
  }

  /** Act out one scene, starting no earlier than `at`. */
  add(scene: Scene, at: number): void {
    if (scene.kind === "DAY_END") {
      this.act(scene, at);
      const end = at + 8;
      this.nights.push([at, end]);
      this.lastT = Math.max(this.lastT, end);
      for (const c of this.cast) this.goHome(c.id, at);
      return;
    }
    const actor = this.ensureFigure(scene.actor || `ghost:${scene.slot}`, scene.slot);
    const helper = scene.helper ? this.ensureFigure(scene.helper, this.castById.get(scene.helper)?.slot ?? "PARTS_ADVISOR") : null;
    const t = this.startOf(at, actor);
    const money = scene.amountCents ? "money" : "info";

    switch (scene.kind) {
      case "WALK_IN":
      case "QUOTE":
      case "ORDER_SIGNED": {
        const seat = this.home(actor);
        const guest = this.guestSpot(actor);
        const c = this.customerIn(scene.id, scene.customer, guest, t);
        const meet = Math.max(c.arrive, this.walk(actor, seat, t));
        this.act(scene, meet);
        this.say(actor, scene, meet, 4, scene.kind === "WALK_IN" ? "info" : money);
        if (scene.kind !== "WALK_IN") this.fly("paper", "#ffffff", seat.pt, guest.pt, meet + 1);
        if (scene.kind === "ORDER_SIGNED") {
          const car = this.onSite(scene.vehicle);
          if (car) this.say(car, scene, meet + 1, 6, "ok", "sold");
          if (scene.tradeIn) {
            const lot = this.freeSpot("vo");
            if (lot) this.drive(scene.tradeIn, lot, meet + 2);
          }
        }
        this.customerOut(c.id, meet + 5);
        this.done(actor, meet + 4);
        break;
      }
      case "APPROVAL": {
        const other = helper ?? actor;
        const to = scene.detail === "asked" ? PLACES.managerGuest : PLACES.deskSide(this.deskOf(other));
        const arrive = this.walk(actor, to, t);
        this.act(scene, arrive);
        this.say(actor, scene, arrive, 3, scene.detail === "rejected" ? "warn" : "ok", scene.detail ?? undefined);
        this.goHome(actor, arrive + 3);
        break;
      }
      case "ORDER_INVOICED":
      case "FACTORY_ORDER":
      case "FACTORY_SHIPPED":
      case "PO_SENT":
      case "WARRANTY":
      case "SUPPLIER_INVOICE":
      case "PAYMENT_IN":
      case "PAYMENT_OUT":
      case "LETTERING":
      case "JOURNAL":
      case "PERIOD_LOCK":
      case "APPOINTMENT":
      case "JOB_DECIDED":
      case "VO_COST":
      case "GENERIC": {
        const desk = this.home(actor);
        const arrive = scene.kind === "GENERIC" || scene.kind === "VO_COST" ? t : this.walk(actor, desk, t);
        const here = this.pos.get(actor)!;
        this.act(scene, arrive);
        this.say(actor, scene, arrive, 3, scene.kind === "PERIOD_LOCK" ? "warn" : money);
        if (scene.kind === "ORDER_INVOICED") {
          this.fly("paper", "#ffffff", here, PLACES.accountant.pt, arrive + 0.5);
          if (scene.effects.cashInCents) this.fly("coin", "#f2c230", walkway(10), PLACES.accountant.pt, arrive + 1);
        } else if (scene.kind === "FACTORY_ORDER" || scene.kind === "PO_SENT" || scene.kind === "WARRANTY") {
          this.fly("plane", "#ffffff", here, P(here.x - 4, -4), arrive + 0.5);
        } else if (scene.kind === "SUPPLIER_INVOICE") {
          this.fly("paper", "#fff7d6", P(here.x + 3, -3), here, arrive);
        } else if (scene.kind === "PAYMENT_IN") {
          this.fly("coin", "#f2c230", walkway(here.x), here, arrive);
        } else if (scene.kind === "PAYMENT_OUT") {
          this.fly("coin", "#f2c230", here, P(here.x + 2, -4), arrive + 0.5);
        } else if (scene.kind === "JOURNAL" || scene.kind === "LETTERING") {
          this.fly("paper", "#ffffff", here, PLACES.binder.pt, arrive + 0.5);
        } else if (scene.kind === "PERIOD_LOCK") {
          const lock = this.addProp("lock", "#f2c230", PLACES.binder.pt, arrive, 1.3);
          this.sprites.get(lock)!.died = Infinity;
        } else if (scene.kind === "VO_COST") {
          const car = this.onSite(scene.vehicle);
          if (car) this.say(car, scene, arrive, 3, "money");
        }
        this.done(actor, arrive + 2);
        break;
      }
      case "DELIVERY": {
        const spot: CarSpot = { kind: "delivery", i: 0 };
        let carReady = t;
        if (scene.vehicle) {
          if (this.onSite(scene.vehicle)) carReady = this.drive(scene.vehicle, spot, t).arrive;
          else this.materialise(scene.vehicle, spot, t);
        }
        const staff = this.walk(actor, PLACES.deliveryStaff, t);
        const c = this.customerIn(scene.id, scene.customer, PLACES.deliveryGuest, t);
        const meet = Math.max(staff, c.arrive, carReady);
        this.act(scene, meet);
        this.say(actor, scene, meet, 5, "ok");
        const car = scene.vehicle ? `car:${scene.vehicle.id}` : null;
        if (car && this.carAt.has(car)) {
          this.vanish(c.id, meet + 5);
          this.driveAway(car, meet + 5.2);
        } else this.customerOut(c.id, meet + 5);
        this.goHome(actor, meet + 5);
        break;
      }
      case "TRUCK_ARRIVAL":
      case "VO_INTAKE": {
        const kind = scene.kind === "TRUCK_ARRIVAL" ? "vn" : "vo";
        const slot = scene.vehicle && !this.onSite(scene.vehicle) ? this.freeSpot(kind) : null;
        let arrive = t;
        if (scene.kind === "TRUCK_ARRIVAL") {
          const truck = this.addProp("truck", "#d8dde3", P(ROAD_START, ROAD_IN_Y), t, 0);
          const stop = this.push(truck, carRoute("road", TRUCK_STOP).slice(1), t, SPEED.truck);
          arrive = stop;
          if (scene.vehicle && slot) {
            const id = this.addCar(scene.vehicle, P(ROAD_START, ROAD_IN_Y), t);
            this.push(id, carRoute("road", TRUCK_STOP).slice(1), t, SPEED.truck, 0.42);
            this.occupy(id, slot);
            arrive = this.push(id, carRoute(TRUCK_STOP, this.spotPt(slot), undefined, this.spotVia(slot)).slice(1), stop + 0.5, SPEED.car);
          }
          const gone = this.push(truck, [P(TRUCK_STOP.x, ROAD_OUT_Y), P(ROAD_END, ROAD_OUT_Y)], stop + 1.5, SPEED.truck);
          this.vanish(truck, gone);
        } else if (scene.vehicle && slot) arrive = this.drive(scene.vehicle, slot, t).arrive;
        const look = this.walk(actor, PLACES.lotView, t);
        const meet = Math.max(look, arrive);
        this.act(scene, meet);
        this.say(actor, scene, meet, 4, money);
        this.goHome(actor, meet + 4);
        break;
      }
      case "CHECK_IN": {
        const v = scene.vehicle;
        const advisorAt = this.walk(actor, this.home(actor), t);
        if (scene.internal && v) {
          const bay = this.freeSpot("bay") ?? this.freeSpot("readyB");
          let arrive = advisorAt;
          if (bay) arrive = this.onSite(v) ? this.drive(v, bay, t).arrive : (this.materialise(v, bay, t), t);
          if (scene.roId) this.roCar.set(scene.roId, `car:${v.id}`);
          const meet = Math.max(arrive, advisorAt);
          this.act(scene, meet);
          this.say(actor, scene, meet, 3);
          this.done(actor, meet + 2);
          break;
        }
        let meet = advisorAt;
        let customer: string | null = null;
        if (v) {
          // The car sets off so as to reach the drop-off as the previous one leaves it: a morning
          // rush of check-ins overlaps instead of queuing behind the advisor.
          const dropSpot: CarSpot = { kind: "dropOff", i: 0 };
          const approach = pathLength(carRoute("road", this.spotPt(dropSpot))) / SPEED.car;
          const drop = this.drive(v, dropSpot, Math.max(at, this.dropOffFree - approach));
          const c = this.customerIn(scene.id, scene.customer, PLACES.advisorGuest, Math.max(drop.arrive, this.dropOffFree), PLACES.dropOffDoor.pt);
          customer = c.id;
          meet = Math.max(meet, c.arrive);
          if (scene.roId) this.roCar.set(scene.roId, drop.car);
          const bay = this.freeSpot("bay") ?? this.freeSpot("readyB") ?? this.freeSpot("readyA");
          this.dropOffFree = meet + 3;
          if (bay) this.drive(v, bay, meet + 3);
          else this.driveAway(drop.car, meet + 3);
        } else {
          const c = this.customerIn(scene.id, scene.customer, PLACES.advisorGuest, t);
          customer = c.id;
          meet = Math.max(meet, c.arrive);
        }
        this.act(scene, meet);
        this.say(actor, scene, meet, 4);
        if (customer) this.customerOut(customer, meet + 4);
        this.done(actor, meet + 4);
        break;
      }
      case "CLOCK_ON": {
        this.closeWork(actor, t);
        const { bay, ready } = this.carInBay(scene, t);
        const where = bay === null ? this.home(actor) : PLACES.techWork(bay);
        const arrive = Math.max(this.walk(actor, where, t), ready);
        this.act(scene, arrive);
        this.say(actor, scene, arrive, 3);
        if (scene.roId) this.techOn.set(scene.roId, actor);
        if (bay !== null) this.openWork.set(actor, this.work.push({ bay, t0: arrive, t1: Infinity }) - 1);
        this.done(actor, arrive);
        break;
      }
      case "CLOCK_OFF": {
        this.closeWork(actor, t);
        const hours = scene.detail ? (Number(scene.detail) / 100).toFixed(2) : undefined;
        this.act(scene, t);
        this.say(actor, scene, t, 3, "info", hours ? `hours:${hours}` : undefined);
        if (scene.roId && this.techOn.get(scene.roId) === actor) this.techOn.delete(scene.roId);
        this.goHome(actor, t + 3);
        break;
      }
      case "JOB_DONE": {
        const tech = (scene.roId && this.techOn.get(scene.roId)) || actor;
        const s = this.startOf(at, tech);
        const car = scene.roId ? this.roCar.get(scene.roId) : undefined;
        this.act(scene, s);
        this.say(car && this.carAt.has(car) ? car : tech, scene, s, 3, "ok");
        break;
      }
      case "PART_TO_JOB": {
        const tech = this.ensureFigure((scene.roId && this.techOn.get(scene.roId)) || actor, "TECHNICIAN");
        const parts = helper ?? this.ensureFigure(`ghost:PARTS_ADVISOR`, "PARTS_ADVISOR");
        const s = this.startOf(at, tech, parts);
        const a = this.walk(tech, PLACES.counterGuest, s);
        const b = this.walk(parts, this.home(parts), s);
        const meet = Math.max(a, b);
        this.act(scene, meet);
        this.fly("box", "#b98a55", this.pos.get(parts)!, PLACES.counterGuest.pt, meet);
        this.say(parts, scene, meet, 3);
        const bay = this.bayOf(scene.roId);
        this.done(parts, meet + 2);
        const back = this.walk(tech, bay === null ? this.home(tech) : PLACES.techWork(bay), meet + 2);
        this.done(tech, back);
        break;
      }
      case "QC_READY": {
        const bay = this.bayOf(scene.roId);
        const arrive = this.walk(actor, bay === null ? this.home(actor) : PLACES.qcSpot(bay), t);
        this.act(scene, arrive);
        this.say(actor, scene, arrive, 3, "ok");
        const car = scene.roId ? this.roCar.get(scene.roId) : undefined;
        if (bay !== null && car && scene.vehicle) {
          const out = this.freeSpot("readyA", bay) ?? this.freeSpot("readyB");
          if (out) this.drive(scene.vehicle, out, arrive + 2);
        }
        this.goHome(actor, arrive + 3);
        break;
      }
      case "RO_INVOICED":
      case "RO_CLOSED": {
        const car = scene.roId ? this.roCar.get(scene.roId) : undefined;
        const carHere = car && this.carAt.has(car) ? car : null;
        const seat = this.walk(actor, this.home(actor), t);
        if (scene.internal || (!scene.customer && !carHere)) {
          this.act(scene, seat);
          this.say(actor, scene, seat, 3, money);
          if (scene.internal && carHere && scene.vehicle && scene.kind === "RO_INVOICED") {
            const lot = this.freeSpot("vo");
            if (lot) this.drive(scene.vehicle, lot, seat + 2);
          }
          this.done(actor, seat + 2);
          break;
        }
        if (scene.kind === "RO_CLOSED" && !carHere) {
          this.act(scene, seat);
          this.say(actor, scene, seat, 3);
          this.done(actor, seat + 2);
          break;
        }
        const c = this.customerIn(scene.id, scene.customer, PLACES.advisorGuest, t);
        const meet = Math.max(seat, c.arrive);
        this.act(scene, meet);
        this.say(actor, scene, meet, 4, money);
        if (scene.effects.cashInCents) this.fly("coin", "#f2c230", PLACES.advisorGuest.pt, PLACES.advisorSeat.pt, meet + 0.5);
        if (carHere) {
          const side = PLACES.carSide(this.pos.get(carHere)!);
          const reach = this.walk(c.id, side, meet + 3);
          this.vanish(c.id, reach);
          this.driveAway(carHere, reach + 0.3);
          if (scene.roId) this.roCar.delete(scene.roId);
        } else this.customerOut(c.id, meet + 3);
        this.done(actor, meet + 4);
        break;
      }
      case "COUNTER_OPEN":
      case "COUNTER_SALE": {
        const desk = this.walk(actor, this.home(actor), t);
        const c = this.customerIn(scene.id, scene.customer, PLACES.counterGuest, t);
        const meet = Math.max(desk, c.arrive);
        this.act(scene, meet);
        this.say(actor, scene, meet, 3, scene.kind === "COUNTER_SALE" ? "money" : "info");
        if (scene.kind === "COUNTER_SALE") {
          this.fly("box", "#b98a55", this.pos.get(actor)!, PLACES.counterGuest.pt, meet + 0.5);
          if (scene.effects.cashInCents) this.fly("coin", "#f2c230", PLACES.counterGuest.pt, this.pos.get(actor)!, meet + 1.5);
        }
        this.customerOut(c.id, meet + 3);
        this.done(actor, meet + 3);
        break;
      }
      case "GOODS_IN":
      case "TRANSFER": {
        const van = this.addProp("van", scene.kind === "GOODS_IN" ? "#f4f4f4" : "#d9e7f5", P(ROAD_START, ROAD_IN_Y), t, 0);
        const stop = this.push(van, carRoute("road", GOODS_IN).slice(1), t, SPEED.car);
        const walked = this.walk(actor, PLACES.goodsIn, t);
        const meet = Math.max(stop, walked);
        this.act(scene, meet);
        this.say(actor, scene, meet, 4, money, scene.kind === "TRANSFER" && scene.detail ? `to:${scene.detail}` : undefined);
        for (let i = 0; i < 3; i++) {
          if (scene.kind === "GOODS_IN") this.fly("box", "#b98a55", GOODS_IN, PLACES.shelves.pt, meet + 0.6 * i);
          else this.fly("box", "#b98a55", PLACES.goodsIn.pt, GOODS_IN, meet + 0.6 * i);
        }
        const gone = this.push(van, [P(GOODS_IN.x, ROAD_OUT_Y), P(ROAD_END, ROAD_OUT_Y)], meet + 3, SPEED.car);
        this.vanish(van, gone);
        this.goHome(actor, meet + 3);
        break;
      }
      case "CYCLE_COUNT": {
        const arrive = this.walk(actor, PLACES.shelves, t);
        this.act(scene, arrive);
        this.say(actor, scene, arrive, 4);
        this.goHome(actor, arrive + 4);
        break;
      }
      default: {
        this.act(scene, t);
        this.say(actor, scene, t, 3);
        this.done(actor, t + 2);
      }
    }
  }
}

// ── Reading the plan ────────────────────────────────────────────────────────────────────────────
function along(path: Pt[], dist: number): { p: Pt; dx: number; dy: number } {
  let left = dist;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= l || i === path.length - 1) {
      const u = l ? Math.min(1, left / l) : 1;
      return { p: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, dx: b.x - a.x, dy: b.y - a.y };
    }
    left -= l;
  }
  return { p: path[path.length - 1], dx: 0, dy: 0 };
}

/** Where a sprite is at time `t`, or null when it is not on stage. */
export function poseAt(sprite: Sprite, segs: Seg[], t: number): Pose | null {
  if (t < sprite.born || t > sprite.died) return null;
  let last: Seg | null = null;
  for (const s of segs) {
    if (s.t0 > t) break;
    last = s;
    if (t < s.t1) {
      const u = (t - s.t0) / (s.t1 - s.t0 || 1);
      const { p, dx, dy } = along(s.path, u * s.len);
      return { x: p.x, y: p.y, z: s.z + s.arc * Math.sin(Math.PI * u), dx, dy, moving: true };
    }
  }
  if (!last) return { x: sprite.at0.x, y: sprite.at0.y, z: sprite.z0, dx: 1, dy: 0, moving: false };
  const end = last.path[last.path.length - 1];
  const prev = last.path[last.path.length - 2] ?? end;
  return { x: end.x, y: end.y, z: last.z, dx: end.x - prev.x, dy: end.y - prev.y, moving: false };
}

/** The counters' running totals at time `t`. */
export function totalsAt(acts: Act[], t: number): SceneEffects {
  const tot: SceneEffects = { entries: 0, invoices: 0, cashInCents: 0, cashOutCents: 0, carsSold: 0, carsDelivered: 0, rosInvoiced: 0, partsSoldCents: 0 };
  for (const a of acts) {
    if (a.t > t) continue;
    const e = a.scene.effects;
    tot.entries += e.entries;
    tot.invoices += e.invoices;
    tot.cashInCents += e.cashInCents;
    tot.cashOutCents += e.cashOutCents;
    tot.carsSold += e.carsSold;
    tot.carsDelivered += e.carsDelivered;
    tot.rosInvoiced += e.rosInvoiced;
    tot.partsSoldCents += e.partsSoldCents;
  }
  return tot;
}

/** 0 by day, 1 at night: dusk from 18:30 in replay, and around each day-end in live. */
export function nightAt(t: number, nights: [number, number][], replay: boolean): number {
  if (replay) {
    if (t <= CLOSE - 30) return t < OPEN - 20 ? 1 : t < OPEN ? (OPEN - t) / 20 : 0;
    return Math.min(1, (t - (CLOSE - 30)) / 40);
  }
  for (const [a, b] of nights) {
    if (t >= a && t <= b) {
      const u = (t - a) / (b - a);
      return u < 0.3 ? u / 0.3 : u > 0.7 ? (1 - u) / 0.3 : 1;
    }
  }
  return 0;
}

/** Depth for painter's order: further back (smaller x + y) is drawn first. */
export const depth = (x: number, y: number) => x + y;

/** "09:05" for minute 545. */
export function hhmm(minute: number): string {
  const m = Math.max(0, Math.floor(minute));
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** The replay of a whole day: every scene from its scheduled minute. */
export function directDay(cast: CastMember[], day: { snapshot: Snapshot; scenes: Scene[] }): Director {
  const d = new Director(cast, day.snapshot, OPEN);
  for (const s of day.scenes) d.add(s, s.minute ?? OPEN);
  return d;
}

export const EMPTY_SNAPSHOT: Snapshot = { bays: 4, ros: [], vn: [], vo: [] };
