"use client";

import { memo, useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { formatMoney } from "@/lib/money";
import { activityLabel } from "@/lib/activity-label";
import type { SceneEffects } from "@/modules/miniature";
import {
  BAY_X,
  BAY_Y,
  DESK_X,
  DESK_Y,
  HH,
  HW,
  ZU,
  depth,
  iso,
  nightAt,
  poseAt,
  type Bubble,
  type Director,
  type Pose,
  type Sprite,
} from "./engine";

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

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** An iso box: the two faces turned to the viewer and the top. `relative` draws around the origin. */
function Box({ x0, y0, x1, y1, z0 = 0, z1, colour, top, relative, opacity }: { x0: number; y0: number; x1: number; y1: number; z0?: number; z1: number; colour: string; top?: string; relative?: boolean; opacity?: number }) {
  const f = relative ? rel : pts;
  return (
    <g opacity={opacity}>
      <polygon points={f([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]])} fill={shade(colour, -0.12)} />
      <polygon points={f([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]])} fill={shade(colour, -0.28)} />
      <polygon points={f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])} fill={top ?? colour} />
    </g>
  );
}

const Floor = ({ x0, y0, x1, y1, colour }: { x0: number; y0: number; x1: number; y1: number; colour: string }) => <Box x0={x0} y0={y0} x1={x1} y1={y1} z1={0.05} colour={colour} />;

/** Text painted on a wall facing the viewer along x (the plane y = const). */
function WallText({ x, y, z, size, children, fill = "#2b2b2b", weight = 600 }: { x: number; y: number; z: number; size: number; children: ReactNode; fill?: string; weight?: number }) {
  const p = iso(x, y, z);
  return (
    <text transform={`matrix(1,0.5,0,1,${p.sx},${p.sy})`} fontSize={size} fontWeight={weight} fill={fill} textAnchor="middle" style={{ fontFamily: "var(--font-sans, system-ui)" }}>
      {children}
    </text>
  );
}

/** Text painted on the ground. */
function GroundText({ x, y, size, children, fill = "rgba(255,255,255,.85)" }: { x: number; y: number; size: number; children: ReactNode; fill?: string }) {
  const p = iso(x, y, 0.06);
  return (
    <text transform={`matrix(1,0.5,-1,0.5,${p.sx},${p.sy})`} fontSize={size} fontWeight={700} fill={fill} textAnchor="middle" style={{ fontFamily: "var(--font-sans, system-ui)", letterSpacing: 1 }}>
      {children}
    </text>
  );
}

// ── the static model ───────────────────────────────────────────────────────────────────────────
const C = {
  grass: "#bcd99a",
  grassFar: "#a9cc86",
  road: "#5a5f68",
  walkway: "#e7e0d2",
  lot: "#8f969f",
  showroom: "#f3eee5",
  office: "#d8bd98",
  parts: "#c9ced5",
  hall: "#eee3d1",
  workshop: "#b4bac1",
  delivery: "#e4dcf7",
  wall: "#ece6db",
  wood: "#b98a5c",
  hedge: "#6fa35a",
};

export const Ground = memo(function Ground({ site, zones }: { site: string; zones: Record<string, string> }) {
  return (
    <g>
      <polygon points={pts([[-8, 18.2, 0], [36, 18.2, 0], [36, 21, 0], [-8, 21, 0]])} fill={C.grassFar} />
      <polygon points={pts([[-8, 15, 0], [36, 15, 0], [36, 18.2, 0], [-8, 18.2, 0]])} fill={C.road} />
      {Array.from({ length: 36 }, (_, i) => (
        <polygon key={i} points={pts([[-7 + i * 1.25, 16.55, 0], [-6.4 + i * 1.25, 16.55, 0], [-6.4 + i * 1.25, 16.68, 0], [-7 + i * 1.25, 16.68, 0]])} fill="#f4f1e8" opacity={0.8} />
      ))}
      <polygon points={pts([[-8, 12.5, 0], [36, 12.5, 0], [36, 15, 0], [-8, 15, 0]])} fill={C.walkway} />
      <polygon points={pts([[-8, 14.85, 0], [36, 14.85, 0], [36, 15, 0], [-8, 15, 0]])} fill="#cfc6b3" />
      {Array.from({ length: 44 }, (_, i) => (
        <line key={i} {...lineXY(-7 + i, 12.5, -7 + i, 14.85)} stroke="#d6cdbb" strokeWidth={0.5} />
      ))}
      <polygon points={pts([[0, 0, 0], [28, 0, 0], [28, 12.5, 0], [0, 12.5, 0]])} fill={C.grass} />

      {/* lots */}
      <Floor x0={0} y0={0} x1={6.6} y1={12.4} colour={C.lot} />
      {[0.3, 1.5, 2.7, 3.9, 5.1, 6.3, 7.5, 8.7, 9.9, 11.1, 12.3].map((y) => (
        <g key={y}>
          <line {...lineXY(0.35, y, 2.35, y, 0.06)} stroke="#f4f4f4" strokeWidth={0.6} />
          <line {...lineXY(4.25, y, 6.25, y, 0.06)} stroke="#f4f4f4" strokeWidth={0.6} />
        </g>
      ))}
      <line {...lineXY(0.1, 6.3, 6.5, 6.3, 0.06)} stroke="#f2c230" strokeWidth={0.9} />
      <GroundText x={3.3} y={3.3} size={7}>{zones.vn}</GroundText>
      <GroundText x={3.3} y={9.3} size={7}>{zones.vo}</GroundText>

      {/* rooms */}
      <Floor x0={7} y0={0} x1={13.4} y1={3.2} colour={C.office} />
      <Floor x0={7} y0={3.4} x1={13.4} y1={10.2} colour={C.showroom} />
      <Floor x0={10.7} y0={10.5} x1={13.4} y1={12.4} colour={C.delivery} />
      <Floor x0={13.8} y0={0} x1={18.2} y1={6.0} colour={C.parts} />
      <Floor x0={13.8} y0={6.2} x1={18.2} y1={12.4} colour={C.hall} />
      <Floor x0={18.6} y0={0} x1={28} y1={12.4} colour={C.workshop} />
      {Array.from({ length: 7 }, (_, i) => (
        <line key={i} {...lineXY(7 + i, 3.4, 7 + i, 10.2, 0.06)} stroke="#e4ddd0" strokeWidth={0.5} />
      ))}
      {BAY_X.map((x) => (
        <polygon key={x} points={pts([[x - 0.95, BAY_Y - 1.25, 0.06], [x + 0.95, BAY_Y - 1.25, 0.06], [x + 0.95, BAY_Y + 1.25, 0.06], [x - 0.95, BAY_Y + 1.25, 0.06]])} fill="none" stroke="#f2c230" strokeWidth={0.9} />
      ))}
      <line {...lineXY(18.7, 7.0, 27.9, 7.0, 0.06)} stroke="#f2c230" strokeWidth={0.9} strokeDasharray="4 3" />
      <GroundText x={23.3} y={10.6} size={6} fill="rgba(60,60,60,.45)">{zones.ready}</GroundText>

      {/* walls: the back of the building, low partitions inside (a cut-away model) */}
      <Box x0={0} y0={-0.3} x1={6.6} y1={0} z1={0.55} colour={C.hedge} />
      <Box x0={-0.3} y0={0} x1={0} y1={12.4} z1={0.55} colour={C.hedge} />
      <Box x0={7} y0={-0.3} x1={28} y1={0} z1={1.75} colour={C.wall} top="#cbc3b5" />
      <Box x0={6.8} y0={0} x1={7} y1={10.2} z1={0.5} colour="#dfe9f0" opacity={0.9} />
      <Box x0={7} y0={3.2} x1={9.7} y1={3.4} z1={0.45} colour={C.wall} />
      <Box x0={10.7} y0={3.2} x1={13.4} y1={3.4} z1={0.45} colour={C.wall} />
      <Box x0={13.4} y0={0} x1={13.8} y1={12.4} z1={0.45} colour={C.wall} />
      <Box x0={18.2} y0={0} x1={18.6} y1={7.2} z1={0.45} colour={C.wall} />
      <Box x0={18.2} y0={8.0} x1={18.6} y1={12.4} z1={0.45} colour={C.wall} />
      <Box x0={11.0} y0={3.4} x1={11.15} y1={5.6} z1={0.4} colour="#dfe9f0" />
      <Box x0={11.0} y0={5.6} x1={13.4} y1={5.75} z1={0.4} colour="#dfe9f0" />
      <WallText x={10.2} y={0} z={1.25} size={7}>{zones.backOffice}</WallText>
      <WallText x={16.0} y={0} z={1.25} size={7}>{zones.parts}</WallText>
      <WallText x={23.3} y={0} z={1.25} size={7}>{zones.workshop}</WallText>
      <WallText x={9.0} y={3.4} z={0.55} size={5}>{zones.showroom}</WallText>
      <WallText x={16.0} y={6.2} z={0.75} size={5}>{zones.reception}</WallText>
      <WallText x={12.05} y={10.5} z={1.42} size={4.4} fill="#6d4bb5">{zones.delivery}</WallText>

      {/* the site's pylon by the road */}
      <Box x0={0.3} y0={13.0} x1={1.0} y1={13.25} z1={2.6} colour="#24324a" />
      <WallText x={0.65} y={13.25} z={2.05} size={9} fill="#ffffff" weight={800}>
        {site}
      </WallText>
    </g>
  );
});

function lineXY(x0: number, y0: number, x1: number, y1: number, z = 0) {
  const a = iso(x0, y0, z);
  const b = iso(x1, y1, z);
  return { x1: a.sx, y1: a.sy, x2: b.sx, y2: b.sy };
}

/** Windows of the back wall: they light up at night. */
const Windows = memo(function Windows({ night }: { night: number }) {
  const lit = night > 0.35;
  const fill = lit ? "#ffd36b" : "#9fc3dd";
  const list: [number, number, number, number][] = [
    [7.8, 9.0, 0.7, 1.3],
    [11.2, 12.6, 0.7, 1.3],
    ...BAY_X.map((x) => [x - 0.8, x + 0.8, 1.15, 1.5] as [number, number, number, number]),
  ];
  return (
    <g>
      {list.map(([a, b, z0, z1]) => (
        <polygon key={a} points={pts([[a, 0, z0], [b, 0, z0], [b, 0, z1], [a, 0, z1]])} fill={fill} opacity={0.9} />
      ))}
    </g>
  );
});

interface Item {
  d: number;
  key: string;
  node: ReactNode;
}

/** Furniture, drawn in depth order together with the moving sprites. */
function furniture(): Item[] {
  const items: Item[] = [];
  const add = (key: string, x: number, y: number, node: ReactNode) => items.push({ d: depth(x, y), key, node });
  DESK_X.forEach((x, i) =>
    add(
      `desk${i}`,
      x,
      DESK_Y,
      <g>
        <Box x0={x - 0.45} y0={DESK_Y - 0.3} x1={x + 0.45} y1={DESK_Y + 0.3} z1={0.32} colour="#ffffff" top="#f4f1ea" />
        <Box x0={x - 0.15} y0={DESK_Y - 0.22} x1={x + 0.15} y1={DESK_Y - 0.16} z0={0.32} z1={0.6} colour="#333a44" />
      </g>,
    ),
  );
  add("mgr", 12, 4.45, <Box x0={11.5} y0={4.2} x1={12.5} y1={4.7} z1={0.32} colour={C.wood} />);
  add("acc", 8.6, 1.45, <g><Box x0={8.1} y0={1.2} x1={9.1} y1={1.7} z1={0.32} colour={C.wood} /><Box x0={8.45} y0={1.25} x1={8.75} y1={1.31} z0={0.32} z1={0.6} colour="#333a44" /></g>);
  add("dp", 11.8, 1.45, <Box x0={11.3} y0={1.2} x1={12.3} y1={1.7} z1={0.32} colour="#6b4a2f" />);
  add(
    "binders",
    7.2,
    1.6,
    <g>
      <Box x0={7.05} y0={0.4} x1={7.4} y1={2.8} z1={1.0} colour="#d7cdbd" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <polygon key={i} points={pts([[7.4, 0.55 + i * 0.37, 0.55], [7.4, 0.8 + i * 0.37, 0.55], [7.4, 0.8 + i * 0.37, 0.9], [7.4, 0.55 + i * 0.37, 0.9]])} fill={["#c0392b", "#2f6db5", "#3f8f4f", "#f2c230", "#7b4fa0", "#e67e22"][i]} />
      ))}
    </g>,
  );
  add("adv", 15, 9, <Box x0={14.5} y0={8.75} x1={15.5} y1={9.25} z1={0.32} colour="#ffffff" top="#f4f1ea" />);
  add("svm", 17.2, 8.6, <Box x0={16.7} y0={8.35} x1={17.7} y1={8.85} z1={0.32} colour={C.wood} />);
  add("sofa", 17.1, 11.2, <g><Box x0={16.4} y0={11.0} x1={17.8} y1={11.4} z1={0.22} colour="#3d8b8b" /><Box x0={16.4} y0={10.9} x1={17.8} y1={11.0} z1={0.45} colour="#337575" /></g>);
  add("counter", 15.6, 6.0, <Box x0={13.8} y0={5.85} x1={17.5} y1={6.15} z1={0.42} colour="#7d8794" top="#e8eaed" />);
  [0.4, 1.8, 3.7].forEach((y, i) =>
    add(
      `shelf${i}`,
      16,
      y + 0.2,
      <g>
        <Box x0={14.2} y0={y} x1={17.6} y1={y + 0.4} z1={1.1} colour="#6c7a89" />
        {[0.35, 0.7].map((z) => (
          <polygon key={z} points={pts([[14.25, y + 0.4, z], [17.55, y + 0.4, z], [17.55, y + 0.4, z + 0.04], [14.25, y + 0.4, z + 0.04]])} fill="#b98a55" />
        ))}
      </g>,
    ),
  );
  BAY_X.forEach((x, i) => {
    add(`lift${i}a`, x - 0.78, BAY_Y, <Box x0={x - 0.86} y0={BAY_Y - 0.1} x1={x - 0.72} y1={BAY_Y + 0.1} z1={1.15} colour="#e2574c" />);
    add(`lift${i}b`, x + 0.78, BAY_Y, <Box x0={x + 0.72} y0={BAY_Y - 0.1} x1={x + 0.86} y1={BAY_Y + 0.1} z1={1.15} colour="#e2574c" />);
    add(`cart${i}`, x + 0.9, 1.45, <Box x0={x + 0.7} y0={1.3} x1={x + 1.1} y1={1.55} z1={0.5} colour="#c0392b" />);
  });
  add("arch", 10.85, 11.45, <g><Box x0={10.75} y0={10.6} x1={10.9} y1={10.75} z1={1.3} colour="#8e6bd6" /><Box x0={10.75} y0={12.15} x1={10.9} y1={12.3} z1={1.3} colour="#8e6bd6" /><Box x0={10.75} y0={10.6} x1={10.9} y1={12.3} z0={1.3} z1={1.45} colour="#8e6bd6" /></g>);
  add("show1", 8.4, 4.6, <g transform={`translate(${iso(8.4, 4.6).sx},${iso(8.4, 4.6).sy})`}><CarShape colour="#c62f2f" alongX /></g>);
  add("show2", 9.9, 5.5, <g transform={`translate(${iso(9.9, 5.5).sx},${iso(9.9, 5.5).sy})`}><CarShape colour="#f2f2ee" alongX /></g>);
  [1.6, 6.5, 12.6, 19.2, 25.6].forEach((x) => add(`tree${x}`, x, 14.75, <Tree x={x} y={14.75} />));
  return items;
}

const Tree = ({ x, y }: { x: number; y: number }) => {
  const p = iso(x, y);
  return (
    <g transform={`translate(${p.sx},${p.sy})`}>
      <ellipse cx={0} cy={0} rx={6} ry={3} fill="rgba(0,0,0,.18)" />
      <rect x={-1.2} y={-12} width={2.4} height={12} fill="#7a5537" />
      <circle cx={0} cy={-17} r={8} fill="#5d9c4b" />
      <circle cx={-3} cy={-20} r={4} fill="#79b663" />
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
      <rect x={-0.7} y={-30} width={1.4} height={30} fill="#3a3f47" />
      <rect x={-3} y={-31.5} width={6} height={2} rx={1} fill="#3a3f47" />
      <circle cx={0} cy={-29} r={1.6} fill={night > 0.3 ? "#fff1b8" : "#d8d8d8"} />
    </g>
  );
}

// ── sprites ────────────────────────────────────────────────────────────────────────────────────
export function CarShape({ colour, alongX }: { colour: string; alongX: boolean }) {
  const hx = alongX ? 0.85 : 0.45;
  const hy = alongX ? 0.45 : 0.85;
  const cx = alongX ? 0.45 : 0.36;
  const cy = alongX ? 0.36 : 0.45;
  return (
    <g>
      <ellipse cx={0} cy={1} rx={(hx + hy) * HW * 0.85} ry={(hx + hy) * HH * 0.7} fill="rgba(0,0,0,.22)" />
      <Box relative x0={-hx} y0={-hy} x1={hx} y1={hy} z0={0.08} z1={0.4} colour={colour} />
      <Box relative x0={-cx} y0={-cy} x1={cx} y1={cy} z0={0.4} z1={0.68} colour="#3b4654" top={colour} />
      {[-1, 1].map((s) => (
        <polygon key={s} points={rel(alongX ? [[s * hx * 0.62 - 0.12, hy, 0.02], [s * hx * 0.62 + 0.12, hy, 0.02], [s * hx * 0.62 + 0.12, hy, 0.16], [s * hx * 0.62 - 0.12, hy, 0.16]] : [[hx, s * hy * 0.62 - 0.12, 0.02], [hx, s * hy * 0.62 + 0.12, 0.02], [hx, s * hy * 0.62 + 0.12, 0.16], [hx, s * hy * 0.62 - 0.12, 0.16]])} fill="#1d1f22" />
      ))}
    </g>
  );
}

function VanShape({ colour, alongX }: { colour: string; alongX: boolean }) {
  const hx = alongX ? 0.95 : 0.45;
  const hy = alongX ? 0.45 : 0.95;
  return (
    <g>
      <ellipse cx={0} cy={1} rx={(hx + hy) * HW * 0.85} ry={(hx + hy) * HH * 0.7} fill="rgba(0,0,0,.22)" />
      <Box relative x0={-hx} y0={-hy} x1={hx} y1={hy} z0={0.08} z1={0.95} colour={colour} />
      <polygon points={rel(alongX ? [[-hx, hy, 0.5], [hx, hy, 0.5], [hx, hy, 0.6], [-hx, hy, 0.6]] : [[hx, -hy, 0.5], [hx, hy, 0.5], [hx, hy, 0.6], [hx, -hy, 0.6]])} fill="#2f6db5" />
    </g>
  );
}

function TruckShape({ alongX }: { alongX: boolean }) {
  // A car transporter: cab in front, low flat bed behind.
  const L = 1.5;
  const W = 0.5;
  return alongX ? (
    <g>
      <ellipse cx={0} cy={1} rx={34} ry={14} fill="rgba(0,0,0,.2)" />
      <Box relative x0={-L} y0={-W} x1={L - 0.7} y1={W} z0={0.15} z1={0.38} colour="#9aa3ad" />
      <Box relative x0={L - 0.65} y0={-W} x1={L} y1={W} z0={0.08} z1={0.95} colour="#c0392b" />
    </g>
  ) : (
    <g>
      <ellipse cx={0} cy={1} rx={34} ry={14} fill="rgba(0,0,0,.2)" />
      <Box relative x0={-W} y0={-L} x1={W} y1={L - 0.7} z0={0.15} z1={0.38} colour="#9aa3ad" />
      <Box relative x0={-W} y0={L - 0.65} x1={W} y1={L} z0={0.08} z1={0.95} colour="#c0392b" />
    </g>
  );
}

function PersonShape({ colour, moving, phase, flip }: { colour: string; moving: boolean; phase: number; flip: boolean }) {
  const step = moving ? Math.sin(phase) * 1.6 : 0;
  return (
    <g transform={flip ? "scale(-1,1)" : undefined}>
      <ellipse cx={0} cy={0} rx={3.6} ry={1.8} fill="rgba(0,0,0,.25)" />
      <rect x={-2.1} y={-6.5 + Math.max(0, step) * 0.3} width={1.8} height={6.3} rx={0.8} fill="#2b2f36" transform={`rotate(${step * 6},-1.2,-6)`} />
      <rect x={0.3} y={-6.5} width={1.8} height={6.3} rx={0.8} fill="#2b2f36" transform={`rotate(${-step * 6},1.2,-6)`} />
      <rect x={-3} y={-14} width={6} height={8.5} rx={2.4} fill={colour} />
      <circle cx={0} cy={-16.6} r={2.7} fill="#f1c9a5" />
      <path d="M-2.7,-17 a2.7,2.7 0 0 1 5.4,0 z" fill="#4a3426" />
    </g>
  );
}

function PropShape({ s }: { s: Sprite }) {
  switch (s.kind) {
    case "box":
      return <Box relative x0={-0.14} y0={-0.14} x1={0.14} y1={0.14} z1={0.24} colour={s.colour} />;
    case "paper":
      return <polygon points="-3,0 1,-2 4,0 0,2" fill={s.colour} stroke="#9aa3ad" strokeWidth={0.4} />;
    case "coin":
      return (
        <g>
          <circle r={2.8} fill={s.colour} stroke="#b8860b" strokeWidth={0.6} />
          <text y={1.4} fontSize={3.6} textAnchor="middle" fontWeight={800} fill="#8a6200">€</text>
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

function spriteNode(s: Sprite, pose: Pose, t: number, roleLabel: (slot: string) => string): ReactNode {
  const p = iso(pose.x, pose.y, pose.z);
  // Screen direction of travel: right on screen when x - y grows.
  const flip = pose.dx - pose.dy < -0.01;
  const alongX = Math.abs(pose.dx) >= Math.abs(pose.dy);
  let body: ReactNode;
  switch (s.kind) {
    case "person":
      body = (
        <>
          <PersonShape colour={s.colour} moving={pose.moving} phase={t * 9} flip={flip} />
          <title>{s.role === "CUSTOMER" ? roleLabel("CUSTOMER") : `${s.name ?? ""} · ${roleLabel(s.role ?? "")}`}</title>
        </>
      );
      break;
    case "car":
      body = (
        <>
          <CarShape colour={s.colour} alongX={alongX} />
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
    <g transform={`translate(${p.sx.toFixed(1)},${p.sy.toFixed(1)})`} data-testid={s.testId} data-sprite={s.kind}>
      {body}
    </g>
  );
}

// ── bubbles ────────────────────────────────────────────────────────────────────────────────────
const TONES: Record<Bubble["tone"], { fill: string; stroke: string }> = {
  info: { fill: "#ffffff", stroke: "#8a93a0" },
  money: { fill: "#fff6d6", stroke: "#c9a227" },
  ok: { fill: "#e6f6e9", stroke: "#3f8f4f" },
  warn: { fill: "#fde9e7", stroke: "#c0392b" },
};

function BubbleNode({ b, pose, text, sub, kind }: { b: Bubble; pose: Pose; text: string; sub: string | null; kind: Sprite["kind"] }) {
  const p = iso(pose.x, pose.y, pose.z);
  const lift = kind === "person" ? 22 : kind === "car" ? 15 : 10;
  const w = Math.max(text.length * 3.15, (sub?.length ?? 0) * 2.9) + 8;
  const h = sub ? 15 : 9.5;
  const tone = TONES[b.tone];
  const x = p.sx - w / 2;
  const y = p.sy - lift - h;
  return (
    <g className="miniature-bubble">
      <rect x={x} y={y} width={w} height={h} rx={3.5} fill={tone.fill} stroke={tone.stroke} strokeWidth={0.6} />
      <polygon points={`${p.sx - 2.5},${y + h - 0.3} ${p.sx + 2.5},${y + h - 0.3} ${p.sx},${y + h + 3}`} fill={tone.fill} stroke={tone.stroke} strokeWidth={0.6} />
      <rect x={p.sx - 2.2} y={y + h - 1} width={4.4} height={1.4} fill={tone.fill} />
      <text x={p.sx} y={y + 6.6} fontSize={5.6} fontWeight={600} textAnchor="middle" fill="#1f2328">
        {text}
      </text>
      {sub && (
        <text x={p.sx} y={y + 12.4} fontSize={5} textAnchor="middle" fill="#59616b" style={{ fontVariantNumeric: "tabular-nums" }}>
          {sub}
        </text>
      )}
    </g>
  );
}

// ── billboards ─────────────────────────────────────────────────────────────────────────────────
const Billboards = memo(function Billboards({ values, labels, clock }: { values: { key: string; value: string }[]; labels: Record<string, string>; clock: string }) {
  // Six boards along the back wall, from the back office to the end of the workshop (x 7.4–28).
  const width = 3.0;
  const gap = 0.5;
  const start = 7.45;
  return (
    <g>
      {[{ key: "clock", value: clock }, ...values].map((v, i) => {
        const x0 = start + i * (width + gap);
        const x1 = x0 + width;
        return (
          <g key={v.key} data-testid={`billboard-${v.key}`}>
            <polygon points={pts([[x0 + 0.4, -0.15, 1.75], [x0 + 0.5, -0.15, 1.75], [x0 + 0.5, -0.15, 2.0], [x0 + 0.4, -0.15, 2.0]])} fill="#3a3f47" />
            <polygon points={pts([[x1 - 0.5, -0.15, 1.75], [x1 - 0.4, -0.15, 1.75], [x1 - 0.4, -0.15, 2.0], [x1 - 0.5, -0.15, 2.0]])} fill="#3a3f47" />
            <polygon points={pts([[x0, -0.15, 2.0], [x1, -0.15, 2.0], [x1, -0.15, 3.15], [x0, -0.15, 3.15]])} fill={v.key === "clock" ? "#1d2633" : "#24324a"} stroke="#0f1722" strokeWidth={0.6} />
            <WallText x={(x0 + x1) / 2} y={-0.15} z={2.83} size={5} fill="#9fb4d1" weight={500}>
              {labels[v.key]}
            </WallText>
            <WallText x={(x0 + x1) / 2} y={-0.15} z={2.27} size={9.5} fill={v.key === "clock" ? "#ffd36b" : "#ffffff"} weight={800}>
              {v.value}
            </WallText>
          </g>
        );
      })}
    </g>
  );
});

// ── the whole diorama ──────────────────────────────────────────────────────────────────────────
export const VIEWBOX = "-292 -26 762 410";

export function Diorama({ director, t, replay, totals, clock, site }: { director: Director; t: number; replay: boolean; totals: SceneEffects; clock: string; site: string }) {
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
  const labels = useMemo(
    () => ({
      clock: tz("billboards.clock"),
      carsSold: tz("billboards.carsSold"),
      rosInvoiced: tz("billboards.rosInvoiced"),
      partsSold: tz("billboards.partsSold"),
      cashIn: tz("billboards.cashIn"),
      entries: tz("billboards.entries"),
    }),
    [tz],
  );
  const values = useMemo(
    () => [
      { key: "carsSold", value: String(totals.carsSold) },
      { key: "rosInvoiced", value: String(totals.rosInvoiced) },
      { key: "partsSold", value: formatMoney(totals.partsSoldCents, { decimals: false }) },
      { key: "cashIn", value: formatMoney(totals.cashInCents, { decimals: false }) },
      { key: "entries", value: String(totals.entries) },
    ],
    [totals],
  );
  const fixed = useMemo(() => furniture(), []);
  const roleLabel = (slot: string) => (slot === "CUSTOMER" ? tz("customer") : tRoles.has(slot) ? tRoles(slot) : slot);

  const poses = new Map<string, { s: Sprite; pose: Pose }>();
  const items: Item[] = [...fixed];
  for (const s of director.sprites.values()) {
    const pose = poseAt(s, director.segs.get(s.id) ?? [], t);
    if (!pose) continue;
    poses.set(s.id, { s, pose });
    // Riding or flying sprites sort a little forward so they stay on top of what they pass over.
    items.push({ d: depth(pose.x, pose.y) + (pose.z > 0.2 ? 0.6 : 0) + (s.kind === "person" ? 0.05 : 0), key: s.id, node: spriteNode(s, pose, t, roleLabel) });
  }
  items.sort((a, b) => a.d - b.d);

  const sparks = director.work.filter((w) => t >= w.t0 && t < w.t1);
  const bubbles = director.bubbles.filter((b) => t >= b.t0 && t < b.t1 && poses.has(b.sprite));

  return (
    <svg viewBox={VIEWBOX} className="miniature-svg block h-auto w-full" role="img" aria-label={tz("title")}>
      <Ground site={site} zones={zones} />
      <Windows night={night} />
      <Billboards values={values} labels={labels} clock={clock} />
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
          <rect x={-300} y={-26} width={752} height={404} fill="#0b1a3a" opacity={0.5 * night} />
          {LAMPS.map(([x, y]) => {
            const p = iso(x, y, 1.85);
            return <circle key={x} cx={p.sx} cy={p.sy + 18} r={26} fill="url(#miniature-glow)" opacity={night} />;
          })}
        </g>
      )}
      {bubbles.map((b) => {
        const { s, pose } = poses.get(b.sprite)!;
        const sc = b.scene;
        let text: string;
        if (b.text?.startsWith("hours:")) text = tz("bubbles.hours", { h: b.text.slice(6) });
        else if (b.text?.startsWith("to:")) text = tz("bubbles.to", { site: b.text.slice(3) });
        else if (b.text && tz.has(`bubbles.${b.text}`)) text = tz(`bubbles.${b.text}`);
        else text = activityLabel(ta, sc.code);
        const parts = [sc.number, sc.amountCents ? formatMoney(sc.amountCents, { decimals: false }) : null].filter(Boolean);
        return <BubbleNode key={b.id} b={b} pose={pose} kind={s.kind} text={text.length > 30 ? `${text.slice(0, 29)}…` : text} sub={parts.length ? parts.join(" · ") : null} />;
      })}
      <defs>
        <radialGradient id="miniature-glow">
          <stop offset="0%" stopColor="#ffe9a8" stopOpacity={0.55} />
          <stop offset="100%" stopColor="#ffe9a8" stopOpacity={0} />
        </radialGradient>
      </defs>
    </svg>
  );
}
