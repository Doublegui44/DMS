/**
 * A used car's picture on the website (D-096): a side view drawn from its body style and its paint,
 * so every advert has a picture without photos, works offline (desktop app) and never changes
 * between visits. Pure: geometry only, `car-picture.tsx` draws it.
 */
import { paint as paintOf } from "@/components/miniature/engine";

export type BodyStyle = "CITY" | "COMPACT" | "SUV";

const SUV = /(^|[^0-9])[2345]008($|[^0-9])|aircross|captur|duster|c-hr|puma|kadjar|arkana|austral|koleos|rafale|t-roc|t-cross|tiguan|taigo|kuga|juke|qashqai|rav4|yaris cross|bigster|sportage|tucson|ateca|karoq|kamiq|\bsuv\b/i;
const CITY = /(^|[^0-9])[12]0[78]($|[^0-9])|clio|twingo|zoe|\bc[13]\b|sandero|spring|yaris|aygo|polo|fiesta|corsa|micra|\bi[12]0\b|ibiza|fabia|\bup\b/i;

/** SUVs and city cars by model name; anything else is drawn as a compact hatchback. */
export function bodyStyle(model: string): BodyStyle {
  if (SUV.test(model)) return "SUV";
  if (CITY.test(model)) return "CITY";
  return "COMPACT";
}

interface Shape {
  /** x of the rear and front ends (the car faces right). */
  rear: number;
  front: number;
  wheelR: number;
  /** x of the rear and front wheel centres. */
  wheels: [number, number];
  /** y of the body's lower edge, of the top of the rear bumper, of the roof, of the window line. */
  sill: number;
  tail: number;
  roof: number;
  belt: number;
  /** x where the roof starts and ends, and of the windscreen's base; y of the bonnet there and at the nose. */
  roofRear: number;
  roofFront: number;
  cowl: number;
  bonnet: number;
  nose: number;
}

const GROUND = 132;
const SHAPES: Record<BodyStyle, Shape> = {
  CITY: { rear: 44, front: 280, wheelR: 20, wheels: [88, 232], sill: 114, tail: 82, roof: 46, belt: 76, roofRear: 70, roofFront: 172, cowl: 204, bonnet: 78, nose: 88 },
  COMPACT: { rear: 22, front: 298, wheelR: 21, wheels: [80, 240], sill: 114, tail: 82, roof: 48, belt: 74, roofRear: 56, roofFront: 176, cowl: 214, bonnet: 76, nose: 86 },
  SUV: { rear: 20, front: 300, wheelR: 24, wheels: [80, 242], sill: 111, tail: 70, roof: 36, belt: 64, roofRear: 48, roofFront: 184, cowl: 222, bonnet: 66, nose: 76 },
};

export const CAR_VIEWBOX = "0 22 320 120";

export interface CarArt {
  style: BodyStyle;
  paint: string;
  /** Darker paint for edges and lines, lighter for the shoulder's reflection. */
  outline: string;
  lower: string;
  highlight: string;
  body: string;
  /** Dark wheel wells, drawn under the body. */
  wells: string;
  glass: string;
  reflection: string;
  pillars: string;
  doors: string;
  handles: string;
  shoulder: string;
  mirror: string;
  headlight: string;
  taillight: string;
  intake: string;
  rocker: string;
  /** SUVs: plastic around the arches and roof rails. */
  cladding: string | null;
  rails: string | null;
  wheels: { cx: number; cy: number; r: number }[];
  shadow: { cx: number; cy: number; rx: number; ry: number };
}

export function carArt(car: { model: string; colour: string | null; seed: string }): CarArt {
  const style = bodyStyle(car.model);
  const s = SHAPES[style];
  const paint = paintOf(car.colour, car.seed);
  const cy = GROUND - s.wheelR;
  const R = s.wheelR + 4;
  const half = Math.sqrt(R * R - (s.sill - cy) ** 2);
  const large = s.sill > cy ? 1 : 0;
  const [wr, wf] = s.wheels;

  const body = outline([
    { x: s.rear, y: s.sill, r: 6 },
    { x: s.rear, y: s.tail, r: 10 },
    { x: s.roofRear, y: s.roof, r: 18 },
    { x: s.roofFront, y: s.roof, r: 16 },
    { x: s.cowl, y: s.bonnet, r: 8 },
    { x: s.front - 10, y: s.nose, r: 10 },
    { x: s.front, y: s.nose + 12, r: 8 },
    { x: s.front, y: s.sill, r: 6 },
    { x: wf + half, y: s.sill, arc: { r: R, large } },
    { x: wf - half, y: s.sill },
    { x: wr + half, y: s.sill, arc: { r: R, large } },
    { x: wr - half, y: s.sill },
  ]);
  const well = (x: number) => `M ${f(x + half)} ${f(s.sill)} A ${R} ${R} 0 ${large} 0 ${f(x - half)} ${f(s.sill)} Z`;

  // The glass follows the tailgate and the windscreen, set in from the body.
  const atTail = (y: number) => s.rear + ((s.roofRear - s.rear) * (s.tail - y)) / (s.tail - s.roof);
  const atScreen = (y: number) => s.roofFront + ((s.cowl - s.roofFront) * (y - s.roof)) / (s.bonnet - s.roof);
  const top = s.roof + 6;
  const g1 = atTail(s.belt) + 7;
  const g2 = atTail(top) + 9;
  const g3 = atScreen(top) - 6;
  const g4 = atScreen(s.belt) - 7;
  const glass = outline([
    { x: g1, y: s.belt, r: 3 },
    { x: g2, y: top, r: 6 },
    { x: g3, y: top, r: 5 },
    { x: g4, y: s.belt, r: 3 },
  ]);
  const reflection = `M ${f(g2 + 16)} ${top} L ${f(g2 + 30)} ${top} L ${f(g2 + 16)} ${s.belt} L ${f(g2 + 2)} ${s.belt} Z`;
  const b = (g1 + g4) / 2 + (style === "CITY" ? 14 : 8);
  const c = g1 + (b - g1) * 0.3;
  const pillars = [
    `M ${f(b - 3)} ${top - 2} L ${f(b + 3)} ${top - 2} L ${f(b + 5)} ${s.belt + 1} L ${f(b - 1)} ${s.belt + 1} Z`,
    style === "CITY" ? "" : `M ${f(c - 2)} ${top - 2} L ${f(c + 6)} ${top - 2} L ${f(c + 3)} ${s.belt + 1} L ${f(c - 7)} ${s.belt + 1} Z`,
  ].join(" ");

  const low = s.sill - 6;
  const doors = [
    `M ${f(b + 2)} ${s.belt + 2} L ${f(b + 4)} ${low}`,
    `M ${f(g4 + 4)} ${s.belt + 2} L ${f(wf - half - 3)} ${low}`,
    style === "CITY" ? "" : `M ${f(c - 2)} ${s.belt + 2} L ${f(wr + half + 4)} ${low}`,
  ].join(" ");
  const handle = (x: number) => `M ${f(x)} ${s.belt + 9} h 11 a 1.5 1.5 0 0 1 0 3 h -11 a 1.5 1.5 0 0 1 0 -3 Z`;
  const handles = [handle(b - 22), style === "CITY" ? "" : handle(g4 - 30)].join(" ");

  const n = s.nose;
  const t = s.tail;
  return {
    style,
    paint,
    outline: shade(paint, -0.42),
    lower: shade(paint, -0.18),
    highlight: shade(paint, 0.35),
    body,
    wells: `${well(wr)} ${well(wf)}`,
    glass,
    reflection,
    pillars,
    doors,
    handles,
    shoulder: `M ${s.rear + 8} ${s.belt + 7} L ${s.front - 16} ${s.belt + 7}`,
    mirror: `M ${f(g4 - 4)} ${s.belt - 1} l 9 -4 q 3 0 3 3 l -1 4 q -1 2 -4 2 l -7 0 Z`,
    headlight: `M ${s.front - 24} ${n + 1} L ${s.front - 5} ${n + 3} Q ${s.front - 2} ${n + 5} ${s.front - 3} ${n + 8} L ${s.front - 17} ${n + 8} Q ${s.front - 23} ${n + 6} ${s.front - 24} ${n + 1} Z`,
    taillight: `M ${s.rear + 1} ${t + 3} L ${s.rear + 13} ${t + 1} Q ${s.rear + 15} ${t + 4} ${s.rear + 12} ${t + 9} L ${s.rear + 1} ${t + 10} Z`,
    intake: `M ${s.front - 22} ${s.sill - 11} h 17 a 2 2 0 0 1 0 5 h -17 a 2 2 0 0 1 0 -5 Z`,
    rocker: `M ${f(wr + half + 2)} ${s.sill - 7} L ${f(wf - half - 2)} ${s.sill - 7} L ${f(wf - half - 2)} ${s.sill} L ${f(wr + half + 2)} ${s.sill} Z`,
    cladding: style === "SUV" ? `M ${f(wr + half + 1)} ${s.sill} A ${R + 1} ${R + 1} 0 ${large} 0 ${f(wr - half - 1)} ${s.sill} M ${f(wf + half + 1)} ${s.sill} A ${R + 1} ${R + 1} 0 ${large} 0 ${f(wf - half - 1)} ${s.sill}` : null,
    rails: style === "SUV" ? `M ${s.roofRear + 12} ${s.roof} L ${s.roofRear + 12} ${s.roof - 4} L ${s.roofFront - 14} ${s.roof - 4} L ${s.roofFront - 14} ${s.roof}` : null,
    wheels: [wr, wf].map((x) => ({ cx: x, cy, r: s.wheelR })),
    shadow: { cx: (s.rear + s.front) / 2, cy: GROUND + 1, rx: (s.front - s.rear) / 2 - 2, ry: 4.5 },
  };
}

interface Vertex {
  x: number;
  y: number;
  /** Corner radius. */
  r?: number;
  /** An arch to the next vertex instead of a straight line. */
  arc?: { r: number; large: 0 | 1 };
}

/** A closed path through the vertices, corners rounded with quadratic curves. */
function outline(vs: Vertex[]): string {
  const parts: string[] = [];
  vs.forEach((v, i) => {
    const prev = vs[(i - 1 + vs.length) % vs.length];
    const next = vs[(i + 1) % vs.length];
    const move = i === 0 ? "M" : "L";
    if (v.r) {
      const a = toward(v, prev, v.r);
      const b = toward(v, next, v.r);
      parts.push(`${move} ${f(a.x)} ${f(a.y)} Q ${f(v.x)} ${f(v.y)} ${f(b.x)} ${f(b.y)}`);
    } else parts.push(`${move} ${f(v.x)} ${f(v.y)}`);
    if (v.arc) parts.push(`A ${v.arc.r} ${v.arc.r} 0 ${v.arc.large} 0 ${f(next.x)} ${f(next.y)}`);
  });
  return `${parts.join(" ")} Z`;
}

function toward(from: Vertex, to: Vertex, r: number) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const d = Math.min(r, len / 2);
  return { x: from.x + (dx / len) * d, y: from.y + (dy / len) * d };
}

const f = (n: number) => String(Math.round(n * 10) / 10);

/** Darken (amount < 0) or lighten (amount > 0) a #rrggbb colour. */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)));
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(ch);
  return `#${((1 << 24) | (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]).toString(16).slice(1)}`;
}
