"use client";

import { memo, useMemo, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { formatMoney } from "@/lib/money";
import { activityLabel } from "@/lib/activity-label";
import {
  BAY_X,
  BAY_Y,
  DESK_X,
  DESK_Y,
  HH,
  HW,
  ZONES,
  ZU,
  depth,
  iso,
  nightAt,
  poseAt,
  type Bubble,
  type Director,
  type Pose,
  type Sprite,
  type ZoneKey,
} from "./engine";

/*
 * The white model (D-093): the site is an architect's model in white card, and colour appears only
 * where the DMS acts now. A figure takes its job's colour from the start of its scene to its last
 * word, the car of that scene its paint, and the room it acts in a dashed outline. Cars on the move,
 * vans, trucks and the things thrown about are in colour too; everything else stays white.
 * The model's materials are CSS variables (`--mm-*` in globals.css), so it follows the theme.
 */

// ── drawing helpers ────────────────────────────────────────────────────────────────────────────
type P3 = [number, number, number];
const pts = (list: P3[]) =>
  list
    .map(([x, y, z]) => {
      const p = iso(x, y, z);
      return `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`;
    })
    .join(" ");
/** Relative to a sprite's own origin. */
const rel = (list: P3[]) => list.map(([x, y, z]) => `${((x - y) * HW).toFixed(1)},${((x + y) * HH - z * ZU).toFixed(1)}`).join(" ");
const quad = (x0: number, y0: number, x1: number, y1: number, z = 0.01) => pts([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]);

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** A box's faces: its top, the face turned to the front left (y = y1), the one turned to the front right (x = x1), and its edges. */
interface Faces {
  top: string;
  left: string;
  right: string;
  edge: string;
}
const v = (name: string) => `var(--mm-${name})`;
const WHITE: Faces = { top: v("1"), left: v("2"), right: v("3"), edge: v("edge") };
const GREY: Faces = { top: v("post-1"), left: v("post-2"), right: v("post-3"), edge: v("edge") };
const PLINTH: Faces = { top: v("plinth-1"), left: v("plinth-2"), right: v("plinth-3"), edge: v("edge") };
const GLASS: Faces = { top: v("glass"), left: v("glass"), right: v("glass"), edge: v("glass-edge") };
/** A painted part: its colour on top, darker on the sides. */
const painted = (hex: string): Faces => ({ top: hex, left: shade(hex, -0.12), right: shade(hex, -0.26), edge: shade(hex, -0.38) });

function Box({ x0, y0, x1, y1, z0 = 0, z1, m, relative, opacity }: { x0: number; y0: number; x1: number; y1: number; z0?: number; z1: number; m: Faces; relative?: boolean; opacity?: number }) {
  const f = relative ? rel : pts;
  return (
    <g opacity={opacity} style={{ stroke: m.edge, strokeWidth: 0.4, strokeLinejoin: "round" }}>
      <polygon points={f([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]])} style={{ fill: m.left }} />
      <polygon points={f([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]])} style={{ fill: m.right }} />
      <polygon points={f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])} style={{ fill: m.top }} />
    </g>
  );
}

function Flat({ x0, y0, x1, y1, fill, edge, z }: { x0: number; y0: number; x1: number; y1: number; fill: string; edge?: string; z?: number }) {
  return <polygon points={quad(x0, y0, x1, y1, z)} style={{ fill, stroke: edge, strokeWidth: edge ? 0.4 : undefined }} />;
}

/** The light comes from high at the back left: a shadow is the footprint swept toward the front right. */
function shadowPts(x0: number, y0: number, x1: number, y1: number, h: number): string {
  const dx = 0.8 * h;
  const dy = 0.4 * h;
  const z = 0.02;
  return pts([[x0, y0, z], [x1, y0, z], [x1 + dx, y0 + dy, z], [x1 + dx, y1 + dy, z], [x0 + dx, y1 + dy, z], [x0, y1, z]]);
}

/** Text on a wall facing the viewer along x (the plane y = const). */
function WallText({ x, y, z, size, children, fill = v("ink-2"), weight = 600 }: { x: number; y: number; z: number; size: number; children: ReactNode; fill?: string; weight?: number }) {
  const p = iso(x, y, z);
  return (
    <text transform={`matrix(1,0.5,0,1,${p.sx},${p.sy})`} fontSize={size} fontWeight={weight} style={{ fill, fontFamily: "var(--font-sans, system-ui)" }} textAnchor="middle">
      {children}
    </text>
  );
}

/** Text on the ground, running along x, or along y to fit down an aisle. */
function GroundText({ x, y, size, along = "x", children }: { x: number; y: number; size: number; along?: "x" | "y"; children: ReactNode }) {
  const p = iso(x, y, 0.06);
  return (
    <text transform={along === "x" ? `matrix(1,0.5,-1,0.5,${p.sx},${p.sy})` : `matrix(1,-0.5,1,0.5,${p.sx},${p.sy})`} fontSize={size} fontWeight={600} style={{ fill: v("ink-2"), fontFamily: "var(--font-sans, system-ui)", letterSpacing: 1 }} textAnchor="middle">
      {children}
    </text>
  );
}

function lineXY(x0: number, y0: number, x1: number, y1: number, z = 0) {
  const a = iso(x0, y0, z);
  const b = iso(x1, y1, z);
  return { x1: a.sx, y1: a.sy, x2: b.sx, y2: b.sy };
}

// ── the static model ───────────────────────────────────────────────────────────────────────────
/** The plinth, the road and the floors: what lies flat. */
const Floors = memo(function Floors({ zones }: { zones: Record<string, string> }) {
  const mark = { stroke: v("mark") };
  const bay = { stroke: v("bay") };
  return (
    <g>
      <Box x0={-1} y0={-1} x1={29.4} y1={18.3} z0={-0.55} z1={0} m={PLINTH} />
      <Flat x0={-1} y0={15.1} x1={29.4} y1={18.0} fill={v("road")} />
      {Array.from({ length: 19 }, (_, i) => (
        <Flat key={i} x0={-0.6 + i * 1.6} y0={16.56} x1={0.2 + i * 1.6} y1={16.66} fill={v("mark")} z={0.015} />
      ))}
      <Flat x0={-1} y0={14.85} x1={29.4} y1={15.1} fill={v("walk")} />
      <Flat x0={-1} y0={12.5} x1={29.4} y1={14.85} fill={v("apron")} />

      {/* lots */}
      <Flat x0={0} y0={0} x1={6.6} y1={12.4} fill={v("lot")} edge={v("floor-edge")} />
      {[0.3, 1.5, 2.7, 3.9, 5.1, 6.3, 7.5, 8.7, 9.9, 11.1, 12.3].map((y) => (
        <g key={y} style={mark} strokeWidth={0.6}>
          <line {...lineXY(0.35, y, 2.35, y, 0.02)} />
          <line {...lineXY(4.25, y, 6.25, y, 0.02)} />
        </g>
      ))}
      <line {...lineXY(0.1, 6.3, 6.5, 6.3, 0.02)} style={bay} strokeWidth={0.9} />
      <GroundText x={3.35} y={3.3} size={7} along="y">
        {zones.vn}
      </GroundText>
      <GroundText x={3.35} y={9.3} size={7} along="y">
        {zones.vo}
      </GroundText>

      {/* rooms */}
      <Flat x0={7} y0={0} x1={13.4} y1={3.2} fill={v("room")} edge={v("floor-edge")} />
      <Flat x0={7} y0={3.4} x1={13.4} y1={10.2} fill={v("showroom")} edge={v("floor-edge")} />
      <Flat x0={10.7} y0={10.5} x1={13.4} y1={12.4} fill={v("room")} edge={v("floor-edge")} />
      <Flat x0={13.8} y0={0} x1={18.2} y1={6.0} fill={v("room")} edge={v("floor-edge")} />
      <Flat x0={13.8} y0={6.2} x1={18.2} y1={12.4} fill={v("room")} edge={v("floor-edge")} />
      <Flat x0={18.6} y0={0} x1={28} y1={12.4} fill={v("shop")} edge={v("floor-edge")} />
      {BAY_X.map((x) => (
        <polygon key={x} points={quad(x - 0.95, BAY_Y - 1.25, x + 0.95, BAY_Y + 1.25, 0.02)} fill="none" style={bay} strokeWidth={0.7} />
      ))}
      <line {...lineXY(18.7, 7.0, 27.9, 7.0, 0.02)} style={bay} strokeWidth={0.7} strokeDasharray="4 3" />
      <GroundText x={23.3} y={10.6} size={6}>
        {zones.ready}
      </GroundText>
    </g>
  );
});

/** Walls, partitions and the pylon, drawn over the shadows and under the furniture and figures. */
const Structure = memo(function Structure({ site, zones }: { site: string; zones: Record<string, string> }) {
  return (
    <g>
      <Box x0={0} y0={-0.3} x1={6.6} y1={0} z1={0.4} m={WHITE} />
      <Box x0={-0.3} y0={0} x1={0} y1={12.4} z1={0.4} m={WHITE} />
      <Box x0={7} y0={-0.3} x1={28} y1={0} z1={1.75} m={WHITE} />
      <Box x0={6.8} y0={0} x1={7} y1={10.2} z1={0.5} m={GLASS} opacity={0.85} />
      <Box x0={7} y0={3.2} x1={9.7} y1={3.4} z1={0.45} m={WHITE} />
      <Box x0={10.7} y0={3.2} x1={13.4} y1={3.4} z1={0.45} m={WHITE} />
      <Box x0={13.4} y0={0} x1={13.8} y1={12.4} z1={0.45} m={WHITE} />
      <Box x0={18.2} y0={0} x1={18.6} y1={7.2} z1={0.45} m={WHITE} />
      <Box x0={18.2} y0={8.0} x1={18.6} y1={12.4} z1={0.45} m={WHITE} />
      <Box x0={11.0} y0={3.4} x1={11.15} y1={5.6} z1={0.4} m={GLASS} opacity={0.85} />
      <Box x0={11.0} y0={5.6} x1={13.4} y1={5.75} z1={0.4} m={GLASS} opacity={0.85} />
      <WallText x={10.2} y={0} z={1.36} size={7}>
        {zones.backOffice}
      </WallText>
      <WallText x={16.0} y={0} z={1.25} size={7}>
        {zones.parts}
      </WallText>
      <WallText x={23.3} y={0} z={0.72} size={7}>
        {zones.workshop}
      </WallText>
      <WallText x={9.0} y={3.4} z={0.55} size={5}>
        {zones.showroom}
      </WallText>
      <WallText x={16.0} y={6.2} z={0.75} size={5}>
        {zones.reception}
      </WallText>
      <WallText x={12.05} y={10.5} z={1.62} size={4.4}>
        {zones.delivery}
      </WallText>

      {/* the site's pylon by the road */}
      <Box x0={0.3} y0={13.0} x1={1.0} y1={13.25} z1={2.6} m={WHITE} />
      <WallText x={0.65} y={13.25} z={2.05} size={9} fill={v("ink")} weight={700}>
        {site}
      </WallText>
    </g>
  );
});

/** Windows of the back wall: they light up at night. */
const Windows = memo(function Windows({ lit }: { lit: boolean }) {
  const list: [number, number, number, number][] = [
    [7.8, 9.0, 0.7, 1.3],
    [11.2, 12.6, 0.7, 1.3],
    ...BAY_X.map((x) => [x - 0.8, x + 0.8, 1.15, 1.5] as [number, number, number, number]),
  ];
  return (
    <g style={{ fill: lit ? "#ffd36b" : v("glass"), stroke: v("glass-edge") }} strokeWidth={0.4}>
      {list.map(([a, b, z0, z1]) => (
        <polygon key={a} points={pts([[a, 0, z0], [b, 0, z0], [b, 0, z1], [a, 0, z1]])} />
      ))}
    </g>
  );
});

interface Item {
  d: number;
  key: string;
  node: ReactNode;
}

/** Furniture in depth order (drawn among the moving sprites), and the shadows of everything fixed. */
function buildModel(): { items: Item[]; shadows: ReactNode[] } {
  const items: Item[] = [];
  const shadows: ReactNode[] = [];
  const cast = (x0: number, y0: number, x1: number, y1: number, h: number) => shadows.push(<polygon key={`s${shadows.length}`} points={shadowPts(x0, y0, x1, y1, h)} />);
  const add = (key: string, x: number, y: number, node: ReactNode) => items.push({ d: depth(x, y), key, node });
  const box = (key: string, x0: number, y0: number, x1: number, y1: number, h: number, m: Faces = WHITE) => {
    cast(x0, y0, x1, y1, h);
    add(key, (x0 + x1) / 2, (y0 + y1) / 2, <Box x0={x0} y0={y0} x1={x1} y1={y1} z1={h} m={m} />);
  };

  // Walls and partitions: drawn by <Structure>, shadows here.
  cast(0, -0.3, 6.6, 0, 0.4);
  cast(-0.3, 0, 0, 12.4, 0.4);
  cast(7, -0.3, 28, 0, 1.75);
  cast(7, 3.2, 9.7, 3.4, 0.45);
  cast(10.7, 3.2, 13.4, 3.4, 0.45);
  cast(13.4, 0, 13.8, 12.4, 0.45);
  cast(18.2, 0, 18.6, 7.2, 0.45);
  cast(18.2, 8.0, 18.6, 12.4, 0.45);
  cast(0.3, 13.0, 1.0, 13.25, 2.6);

  DESK_X.forEach((x, i) => {
    cast(x - 0.45, DESK_Y - 0.3, x + 0.45, DESK_Y + 0.3, 0.32);
    add(
      `desk${i}`,
      x,
      DESK_Y,
      <g>
        <Box x0={x - 0.45} y0={DESK_Y - 0.3} x1={x + 0.45} y1={DESK_Y + 0.3} z1={0.32} m={WHITE} />
        <Box x0={x - 0.15} y0={DESK_Y - 0.22} x1={x + 0.15} y1={DESK_Y - 0.16} z0={0.32} z1={0.6} m={GREY} />
      </g>,
    );
  });
  box("mgr", 11.5, 4.2, 12.5, 4.7, 0.32);
  cast(8.1, 1.2, 9.1, 1.7, 0.32);
  add(
    "acc",
    8.6,
    1.45,
    <g>
      <Box x0={8.1} y0={1.2} x1={9.1} y1={1.7} z1={0.32} m={WHITE} />
      <Box x0={8.45} y0={1.25} x1={8.75} y1={1.31} z0={0.32} z1={0.6} m={GREY} />
    </g>,
  );
  box("dp", 11.3, 1.2, 12.3, 1.7, 0.32);
  cast(7.05, 0.4, 7.4, 2.8, 1.0);
  add(
    "binders",
    7.2,
    1.6,
    <g>
      <Box x0={7.05} y0={0.4} x1={7.4} y1={2.8} z1={1.0} m={WHITE} />
      <g style={{ fill: v("post-2") }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <polygon key={i} points={pts([[7.4, 0.6 + i * 0.37, 0.55], [7.4, 0.78 + i * 0.37, 0.55], [7.4, 0.78 + i * 0.37, 0.9], [7.4, 0.6 + i * 0.37, 0.9]])} />
        ))}
      </g>
    </g>,
  );
  box("adv", 14.5, 8.75, 15.5, 9.25, 0.32);
  box("svm", 16.7, 8.35, 17.7, 8.85, 0.32);
  cast(16.4, 10.9, 17.8, 11.4, 0.45);
  add(
    "sofa",
    17.1,
    11.2,
    <g>
      <Box x0={16.4} y0={11.0} x1={17.8} y1={11.4} z1={0.22} m={WHITE} />
      <Box x0={16.4} y0={10.9} x1={17.8} y1={11.0} z1={0.45} m={WHITE} />
    </g>,
  );
  cast(13.8, 5.85, 17.5, 6.15, 0.42);
  add("counter", 15.6, 6.0, <Box x0={13.8} y0={5.85} x1={17.5} y1={6.15} z1={0.42} m={WHITE} />);
  [0.4, 1.8, 3.7].forEach((y, i) => {
    cast(14.2, y, 17.6, y + 0.4, 1.1);
    add(
      `shelf${i}`,
      16,
      y + 0.2,
      <g>
        <Box x0={14.2} y0={y} x1={17.6} y1={y + 0.4} z1={1.1} m={WHITE} />
        <g style={{ fill: v("post-2") }}>
          {[0.35, 0.7].map((z) => (
            <polygon key={z} points={pts([[14.25, y + 0.4, z], [17.55, y + 0.4, z], [17.55, y + 0.4, z + 0.04], [14.25, y + 0.4, z + 0.04]])} />
          ))}
        </g>
      </g>,
    );
  });
  BAY_X.forEach((x, i) => {
    box(`lift${i}a`, x - 0.86, BAY_Y - 0.1, x - 0.72, BAY_Y + 0.1, 1.15, GREY);
    box(`lift${i}b`, x + 0.72, BAY_Y - 0.1, x + 0.86, BAY_Y + 0.1, 1.15, GREY);
    box(`cart${i}`, x + 0.7, 1.3, x + 1.1, 1.55, 0.5);
  });
  cast(10.75, 10.6, 10.9, 12.3, 1.45);
  add(
    "arch",
    10.85,
    11.45,
    <g>
      <Box x0={10.75} y0={10.6} x1={10.9} y1={10.75} z1={1.3} m={WHITE} />
      <Box x0={10.75} y0={12.15} x1={10.9} y1={12.3} z1={1.3} m={WHITE} />
      <Box x0={10.75} y0={10.6} x1={10.9} y1={12.3} z0={1.3} z1={1.45} m={WHITE} />
    </g>,
  );
  for (const [key, x, y] of [["show1", 8.4, 4.6], ["show2", 9.9, 5.5]] as const) {
    cast(x - 0.88, y - 0.45, x + 0.88, y + 0.45, 0.6);
    const p = iso(x, y);
    add(
      key,
      x,
      y,
      <g transform={`translate(${p.sx},${p.sy})`}>
        <CarShape paint={null} alongX ahead={1} />
      </g>,
    );
  }
  for (const x of [1.6, 6.5, 12.6, 19.2, 25.6]) {
    const p = iso(x, 14.75);
    shadows.push(<ellipse key={`tree${x}`} cx={p.sx + 9} cy={p.sy + 3} rx={8} ry={3.6} />);
    add(`tree${x}`, x, 14.75, <Tree x={x} y={14.75} />);
  }
  return { items, shadows };
}

let model: ReturnType<typeof buildModel> | null = null;
const getModel = () => (model ??= buildModel());

const FixedShadows = memo(function FixedShadows() {
  return <>{getModel().shadows}</>;
});

const Tree = ({ x, y }: { x: number; y: number }) => {
  const p = iso(x, y);
  return (
    <g transform={`translate(${p.sx},${p.sy})`} style={{ stroke: v("edge") }} strokeWidth={0.5}>
      <line x1={0} y1={0} x2={0} y2={-13} strokeWidth={1} />
      <circle cx={0} cy={-20} r={8} style={{ fill: v("1") }} />
    </g>
  );
};

export const LAMPS: [number, number][] = [
  [3.2, 14.75],
  [9.5, 14.75],
  [16, 14.75],
  [22.4, 14.75],
  [27.8, 14.75],
];

function Lamp({ x, y, night }: { x: number; y: number; night: number }) {
  const p = iso(x, y);
  return (
    <g transform={`translate(${p.sx},${p.sy})`}>
      <rect x={-0.6} y={-30} width={1.2} height={30} style={{ fill: v("post-3") }} />
      <rect x={-3} y={-31.4} width={6} height={1.8} rx={0.9} style={{ fill: v("post-3") }} />
      <circle cx={0} cy={-29} r={1.5} style={{ fill: night > 0.3 ? "#fff1b8" : v("1") }} />
    </g>
  );
}

// ── sprites ────────────────────────────────────────────────────────────────────────────────────
/** A car: white card when it is part of the model, its paint and dark glass while it plays a part. */
export function CarShape({ paint, alongX, ahead }: { paint: string | null; alongX: boolean; ahead: 1 | -1 }) {
  const L = 0.88;
  const W = 0.45;
  const [hx, hy] = alongX ? [L, W] : [W, L];
  // The cabin sits toward the back of the car.
  const [c0, c1] = ahead > 0 ? [-0.5, 0.32] : [-0.32, 0.5];
  const cab = alongX ? { x0: c0, x1: c1, y0: -W + 0.07, y1: W - 0.07 } : { x0: -W + 0.07, x1: W - 0.07, y0: c0, y1: c1 };
  const body = paint ? painted(paint) : WHITE;
  const glass: Faces = paint ? { top: paint, left: "#3b4654", right: "#2c3541", edge: body.edge } : { top: v("1"), left: v("cabin-1"), right: v("cabin-2"), edge: v("edge") };
  return (
    <g>
      <Box relative x0={-hx} y0={-hy} x1={hx} y1={hy} z0={0.06} z1={0.36} m={body} />
      <Box relative {...cab} z0={0.36} z1={0.61} m={glass} />
    </g>
  );
}

function VanShape({ colour, alongX }: { colour: string; alongX: boolean }) {
  const hx = alongX ? 0.95 : 0.45;
  const hy = alongX ? 0.45 : 0.95;
  return (
    <g>
      <Box relative x0={-hx} y0={-hy} x1={hx} y1={hy} z0={0.06} z1={0.95} m={painted(colour)} />
      <polygon points={rel(alongX ? [[-hx, hy, 0.5], [hx, hy, 0.5], [hx, hy, 0.6], [-hx, hy, 0.6]] : [[hx, -hy, 0.5], [hx, hy, 0.5], [hx, hy, 0.6], [hx, -hy, 0.6]])} fill="#ffffff" opacity={0.7} />
    </g>
  );
}

function TruckShape({ alongX }: { alongX: boolean }) {
  // A car transporter: cab in front, low flat bed behind.
  const L = 1.5;
  const W = 0.5;
  const cab = painted("#c0392b");
  return alongX ? (
    <g>
      <Box relative x0={-L} y0={-W} x1={L - 0.7} y1={W} z0={0.15} z1={0.38} m={GREY} />
      <Box relative x0={L - 0.65} y0={-W} x1={L} y1={W} z0={0.06} z1={0.95} m={cab} />
    </g>
  ) : (
    <g>
      <Box relative x0={-W} y0={-L} x1={W} y1={L - 0.7} z0={0.15} z1={0.38} m={GREY} />
      <Box relative x0={-W} y0={L - 0.65} x1={W} y1={L} z0={0.06} z1={0.95} m={cab} />
    </g>
  );
}

/** A figurine: white when it waits, in its job's colour while it acts; it bobs as it walks. */
function PersonShape({ colour, moving, phase }: { colour: string | null; moving: boolean; phase: number }) {
  const bob = moving ? -Math.abs(Math.sin(phase)) * 1.2 : 0;
  return (
    <g transform={bob ? `translate(0,${bob.toFixed(2)})` : undefined} style={{ fill: colour ?? v("1"), stroke: colour ? shade(colour, -0.3) : v("figure-edge") }} strokeWidth={0.55}>
      <rect x={-2.8} y={-12.5} width={5.6} height={11.5} rx={2.8} />
      <circle cx={0} cy={-15.3} r={2.8} />
    </g>
  );
}

function PropShape({ s }: { s: Sprite }) {
  switch (s.kind) {
    case "box":
      return <Box relative x0={-0.14} y0={-0.14} x1={0.14} y1={0.14} z1={0.24} m={painted(s.colour)} />;
    case "paper":
      return <polygon points="-3,0 1,-2 4,0 0,2" fill={s.colour} stroke="#9aa3ad" strokeWidth={0.4} />;
    case "coin":
      return (
        <g>
          <circle r={2.8} fill={s.colour} stroke="#b8860b" strokeWidth={0.6} />
          <text y={1.4} fontSize={3.6} textAnchor="middle" fontWeight={800} fill="#8a6200">
            €
          </text>
        </g>
      );
    case "plane":
      return <polygon points="-4,1 4,-2 -1,3 -2,1" fill="#ffffff" stroke="#9aa3ad" strokeWidth={0.4} />;
    case "lock":
      return (
        <g>
          <path d="M-2,-3 v-1.5 a2,2 0 0 1 4,0 v1.5" fill="none" stroke="#8a6200" strokeWidth={0.9} />
          <rect x={-3} y={-3} width={6} height={4.5} rx={0.8} fill={s.colour} stroke="#8a6200" strokeWidth={0.5} />
        </g>
      );
    default:
      return null;
  }
}

/** The colour a sprite shows now, or null for white card. */
function colourOf(s: Sprite, pose: Pose, lit: Map<string, string>): string | null {
  switch (s.kind) {
    case "person":
      return lit.get(s.id) ?? null;
    case "car":
      return lit.get(s.id) ?? (pose.moving ? s.colour : null);
    default:
      return s.colour;
  }
}

function spriteNode(s: Sprite, pose: Pose, t: number, colour: string | null, roleLabel: (slot: string) => string): ReactNode {
  const p = iso(pose.x, pose.y, pose.z);
  const alongX = Math.abs(pose.dx) >= Math.abs(pose.dy);
  const ahead: 1 | -1 = (alongX ? pose.dx : pose.dy) < -0.01 ? -1 : 1;
  let body: ReactNode;
  switch (s.kind) {
    case "person":
      body = (
        <>
          <PersonShape colour={colour} moving={pose.moving} phase={t * 9} />
          <title>{s.role === "CUSTOMER" ? roleLabel("CUSTOMER") : `${s.name ?? ""} · ${roleLabel(s.role ?? "")}`}</title>
        </>
      );
      break;
    case "car":
      body = (
        <>
          <CarShape paint={colour} alongX={alongX} ahead={ahead} />
          {s.label && <title>{s.label}</title>}
        </>
      );
      break;
    case "van":
      body = <VanShape colour={s.colour} alongX={alongX} />;
      break;
    case "truck":
      body = <TruckShape alongX={alongX} />;
      break;
    default:
      body = <PropShape s={s} />;
  }
  return (
    <g transform={`translate(${p.sx.toFixed(1)},${p.sy.toFixed(1)})`} data-testid={s.testId} data-sprite={s.kind} data-lit={colour && (s.kind === "person" || s.kind === "car") ? "" : undefined}>
      {body}
    </g>
  );
}

/** A sprite's shadow on the ground, or null for things in the air. */
function shadowNode(s: Sprite, pose: Pose): ReactNode {
  if (pose.z > 0.2) return null;
  const alongX = Math.abs(pose.dx) >= Math.abs(pose.dy);
  const sweep = (hx: number, hy: number, h: number) => {
    const [a, b] = alongX ? [hx, hy] : [hy, hx];
    return <polygon key={s.id} points={shadowPts(pose.x - a, pose.y - b, pose.x + a, pose.y + b, h)} />;
  };
  switch (s.kind) {
    case "person": {
      const p = iso(pose.x, pose.y);
      return <ellipse key={s.id} cx={p.sx + 2.6} cy={p.sy + 1.6} rx={4.2} ry={2} />;
    }
    case "car":
      return sweep(0.88, 0.45, 0.6);
    case "van":
      return sweep(0.95, 0.45, 0.95);
    case "truck":
      return sweep(1.5, 0.5, 0.95);
    default:
      return null;
  }
}

// ── labels ─────────────────────────────────────────────────────────────────────────────────────
/** A label on a leader line, like the tags pinned on an architect's model. */
interface Tag {
  id: string;
  ax: number;
  ay: number;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  sub: string | null;
  mark: string;
}

const TAG = { font: 7.6, subFont: 6.4, pad: 3.6, swatch: 3.8, rise: 9, gap: 2.5 };

/** Lays out the labels, oldest first, each above its sprite and clear of the ones already placed. */
function placeTags(list: Omit<Tag, "x" | "y" | "w" | "h">[]): Tag[] {
  const placed: Tag[] = [];
  const clash = (r: { x: number; y: number; w: number; h: number }) =>
    placed.some((q) => r.x < q.x + q.w + TAG.gap && q.x < r.x + r.w + TAG.gap && r.y < q.y + q.h + TAG.gap && q.y < r.y + r.h + TAG.gap);
  for (const tag of list) {
    const w = Math.max(tag.text.length * TAG.font * 0.56, (tag.sub?.length ?? 0) * TAG.subFont * 0.56) + TAG.pad * 2 + TAG.swatch + 2.5;
    const h = tag.sub ? 20 : 12.5;
    const fit = (x: number) => Math.max(VIEW.x + 2, Math.min(x, VIEW.x + VIEW.w - 2 - w));
    let best: { x: number; y: number } | null = null;
    for (let k = 0; k < 5 && !best; k++) {
      for (const side of [1, -1]) {
        const x = fit(side > 0 ? tag.ax - 4 : tag.ax + 4 - w);
        const y = Math.max(VIEW.y + 2, tag.ay - TAG.rise - k * (h + TAG.gap) - h);
        if (!clash({ x, y, w, h })) {
          best = { x, y };
          break;
        }
      }
    }
    best ??= { x: fit(tag.ax - 4), y: tag.ay - TAG.rise - h };
    placed.push({ ...tag, ...best, w, h });
  }
  return placed;
}

function TagNode({ tag }: { tag: Tag }) {
  const { x, y, w, h } = tag;
  const lx = Math.max(x + 2, Math.min(tag.ax, x + w - 2));
  return (
    <g className="miniature-tag">
      <line x1={tag.ax} y1={tag.ay} x2={lx} y2={y + h} style={{ stroke: v("ink") }} strokeWidth={0.55} />
      <circle cx={tag.ax} cy={tag.ay} r={1.1} style={{ fill: v("ink") }} />
      <rect x={x} y={y} width={w} height={h} style={{ fill: v("tag"), stroke: v("ink") }} strokeWidth={0.55} />
      <rect x={x + TAG.pad} y={y + 4} width={TAG.swatch} height={TAG.swatch} fill={tag.mark} />
      <text x={x + TAG.pad + TAG.swatch + 2.5} y={y + 9} fontSize={TAG.font} fontWeight={600} style={{ fill: v("ink") }}>
        {tag.text}
      </text>
      {tag.sub && (
        <text x={x + TAG.pad + TAG.swatch + 2.5} y={y + 16.6} fontSize={TAG.subFont} style={{ fill: v("ink-2"), fontVariantNumeric: "tabular-nums" }}>
          {tag.sub}
        </text>
      )}
    </g>
  );
}

const WARN = "#c0392b";

function zoneOf(x: number, y: number): ZoneKey | null {
  for (const k of Object.keys(ZONES) as ZoneKey[]) {
    const z = ZONES[k];
    if (x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) return k;
  }
  return null;
}

// ── the whole diorama ──────────────────────────────────────────────────────────────────────────
/** Framed on the building: the back wall at the top, the road at the bottom; the plinth runs off the edges. */
const VIEW = { x: -226, y: -14, w: 702, h: 368 };
export const VIEWBOX = `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`;

export function Diorama({ director, t, replay, site }: { director: Director; t: number; replay: boolean; site: string }) {
  const tz = useTranslations("miniature");
  const ta = useTranslations("activity");
  const tRoles = useTranslations("roles");
  const night = nightAt(t, director.nights, replay);
  const zones = useMemo(
    () => ({
      vn: tz("zones.vn"),
      vo: tz("zones.vo"),
      backOffice: tz("zones.backOffice"),
      parts: tz("zones.parts"),
      workshop: tz("zones.workshop"),
      showroom: tz("zones.showroom"),
      reception: tz("zones.reception"),
      delivery: tz("zones.delivery"),
      ready: tz("zones.ready"),
    }),
    [tz],
  );
  const roleLabel = (slot: string) => (slot === "CUSTOMER" ? tz("customer") : tRoles.has(slot) ? tRoles(slot) : slot);

  // Who acts now: a figure from the start of its scene to its last word, and the scene's car with it.
  const startOf = new Map<string, number>();
  for (const a of director.acts) startOf.set(a.scene.id, a.t);
  const lit = new Map<string, string>();
  const speaking: Bubble[] = [];
  for (const b of director.bubbles) {
    if (t >= b.t1 || t < Math.min(b.t0, startOf.get(b.scene.id) ?? b.t0)) continue;
    const s = director.sprites.get(b.sprite);
    if (!s) continue;
    if (s.role !== "CUSTOMER") lit.set(s.id, s.colour);
    const car = b.scene.vehicle ? director.sprites.get(`car:${b.scene.vehicle.id}`) : undefined;
    if (car) lit.set(car.id, car.colour);
    if (t >= b.t0) speaking.push(b);
  }
  /** The colour that marks a scene: its actor's job, or red for a refusal or a lock. */
  const markOf = (b: Bubble) => (b.tone === "warn" ? WARN : (director.sprites.get(b.scene.actor)?.colour ?? director.sprites.get(b.sprite)?.colour ?? "#8a93a0"));

  const poses = new Map<string, { s: Sprite; pose: Pose }>();
  const items: Item[] = [...getModel().items];
  const shadows: ReactNode[] = [];
  for (const s of director.sprites.values()) {
    const pose = poseAt(s, director.segs.get(s.id) ?? [], t);
    if (!pose) continue;
    poses.set(s.id, { s, pose });
    // Riding or flying sprites sort a little forward so they stay on top of what they pass over.
    items.push({ d: depth(pose.x, pose.y) + (pose.z > 0.2 ? 0.6 : 0) + (s.kind === "person" ? 0.05 : 0), key: s.id, node: spriteNode(s, pose, t, colourOf(s, pose, lit), roleLabel) });
    const shadow = shadowNode(s, pose);
    if (shadow) shadows.push(shadow);
  }
  items.sort((a, b) => a.d - b.d);

  const sparks = director.work.filter((w) => t >= w.t0 && t < w.t1);
  const now = speaking.filter((b) => poses.has(b.sprite)).sort((a, b) => a.t0 - b.t0 || (a.id < b.id ? -1 : 1));

  // The rooms where something happens, outlined in the colour of who acts there.
  const rooms = new Map<ZoneKey, string>();
  for (const b of now) {
    const { pose } = poses.get(b.sprite)!;
    const zone = zoneOf(pose.x, pose.y);
    if (zone && !rooms.has(zone)) rooms.set(zone, markOf(b));
  }

  const tags = placeTags(
    now.map((b) => {
      const { s, pose } = poses.get(b.sprite)!;
      const sc = b.scene;
      let text: string;
      if (b.text?.startsWith("hours:")) text = tz("bubbles.hours", { h: b.text.slice(6) });
      else if (b.text?.startsWith("to:")) text = tz("bubbles.to", { site: b.text.slice(3) });
      else if (b.text && tz.has(`bubbles.${b.text}`)) text = tz(`bubbles.${b.text}`);
      else text = activityLabel(ta, sc.code);
      const who = s.kind === "person" && s.role !== "CUSTOMER" && s.name ? s.name.split(" ")[0] : null;
      const parts = [who, sc.number, sc.amountCents ? formatMoney(sc.amountCents, { decimals: false }) : null].filter(Boolean);
      const p = iso(pose.x, pose.y, pose.z);
      const lift = s.kind === "person" ? 19 : s.kind === "car" ? 11 : 6;
      return { id: b.id, ax: p.sx, ay: p.sy - lift, text: text.length > 34 ? `${text.slice(0, 33)}…` : text, sub: parts.length ? parts.join(" · ") : null, mark: markOf(b) };
    }),
  );

  return (
    <svg viewBox={VIEWBOX} className="miniature-svg block h-auto w-full" role="img" aria-label={tz("title")}>
      <Floors zones={zones} />
      <g pointerEvents="none">
        {[...rooms].map(([zone, colour]) => {
          const z = ZONES[zone];
          return <polygon key={zone} points={quad(z.x0 + 0.08, z.y0 + 0.08, z.x1 - 0.08, z.y1 - 0.08, 0.03)} fill={colour} fillOpacity={0.06} stroke={colour} strokeWidth={0.9} strokeDasharray="3 2" data-zone={zone} />;
        })}
      </g>
      <g pointerEvents="none" style={{ fill: v("shadow"), opacity: "var(--mm-shadow-o)" } as CSSProperties}>
        <FixedShadows />
        {shadows}
      </g>
      <Structure site={site} zones={zones} />
      <Windows lit={night > 0.35} />
      <g pointerEvents="none">
        {now.map((b) => {
          const { s, pose } = poses.get(b.sprite)!;
          if (s.kind !== "person" && s.kind !== "car") return null;
          const p = iso(pose.x, pose.y, 0);
          const big = s.kind === "car" ? 2.4 : 1;
          const colour = markOf(b);
          return <ellipse key={`halo-${b.id}`} cx={p.sx} cy={p.sy} rx={8.5 * big} ry={4.25 * big} fill={colour} fillOpacity={0.16} stroke={colour} strokeOpacity={0.75} strokeWidth={0.8} />;
        })}
      </g>
      <g>
        {items.map((i) => (
          <g key={i.key}>{i.node}</g>
        ))}
      </g>
      {sparks.map((w, i) => {
        const p = iso(BAY_X[w.bay] + 0.35, BAY_Y + 0.6, 0.55);
        const on = Math.sin(t * 25 + i) > 0;
        return on ? (
          <g key={`${w.bay}-${w.t0}`} transform={`translate(${p.sx},${p.sy})`}>
            <circle r={1.6} fill="#ffe27a" />
            <path d="M0,0 L3,-3 M0,0 L-3,-2 M0,0 L2,3" stroke="#ffb703" strokeWidth={0.7} />
          </g>
        ) : null;
      })}
      {LAMPS.map(([x, y]) => (
        <Lamp key={x} x={x} y={y} night={night} />
      ))}
      {night > 0 && (
        <g pointerEvents="none">
          <rect x={VIEW.x} y={VIEW.y} width={VIEW.w} height={VIEW.h} style={{ fill: v("night") }} opacity={0.5 * night} />
          {LAMPS.map(([x, y]) => {
            const p = iso(x, y, 1.85);
            return <circle key={x} cx={p.sx} cy={p.sy + 18} r={26} fill="url(#miniature-glow)" opacity={night} />;
          })}
        </g>
      )}
      <g pointerEvents="none">
        {tags.map((tag) => (
          <TagNode key={tag.id} tag={tag} />
        ))}
      </g>
      <defs>
        <radialGradient id="miniature-glow">
          <stop offset="0%" stopColor="#ffe9a8" stopOpacity={0.55} />
          <stop offset="100%" stopColor="#ffe9a8" stopOpacity={0} />
        </radialGradient>
      </defs>
    </svg>
  );
}
