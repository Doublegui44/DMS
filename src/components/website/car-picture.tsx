import { cn } from "@/lib/utils";
import { CAR_VIEWBOX, carArt } from "./car-art";

/** A car's side view on the website, in its paint (D-096): drawn, not photographed, so it works offline. */
export function CarPicture({ model, colour, seed, label, className }: { model: string; colour: string | null; seed: string; label: string; className?: string }) {
  const a = carArt({ model, colour, seed });
  return (
    <svg viewBox={CAR_VIEWBOX} role="img" aria-label={label} className={cn("block", className)} data-style={a.style}>
      <ellipse cx={a.shadow.cx} cy={a.shadow.cy} rx={a.shadow.rx} ry={a.shadow.ry} fill="#000" opacity={0.2} />
      {a.wheels.map((w) => (
        <ellipse key={`s${w.cx}`} cx={w.cx} cy={w.cy + w.r} rx={w.r * 0.95} ry={2.6} fill="#000" opacity={0.3} />
      ))}
      <path d={a.wells} fill="#15171b" />
      <path d={a.body} fill={a.paint} stroke={a.outline} strokeWidth={1.1} strokeLinejoin="round" />
      <path d={a.rocker} fill={a.lower} />
      <path d={a.shoulder} stroke={a.highlight} strokeWidth={1.6} strokeLinecap="round" opacity={0.75} fill="none" />
      {a.cladding && <path d={a.cladding} stroke="#2b2f36" strokeWidth={5} fill="none" />}
      {a.rails && <path d={a.rails} stroke="#2b2f36" strokeWidth={2.2} strokeLinejoin="round" fill="none" />}
      <path d={a.glass} fill="#26303c" stroke={a.outline} strokeWidth={0.8} />
      <path d={a.reflection} fill="#fff" opacity={0.12} />
      <path d={a.pillars} fill="#1d2228" />
      <path d={a.doors} stroke={a.outline} strokeWidth={0.9} opacity={0.55} fill="none" />
      <path d={a.handles} fill={a.outline} opacity={0.65} />
      <path d={a.mirror} fill={a.paint} stroke={a.outline} strokeWidth={0.8} />
      <path d={a.headlight} fill="#f4f1e7" stroke={a.outline} strokeWidth={0.8} />
      <path d={a.taillight} fill="#c0262f" stroke={a.outline} strokeWidth={0.6} />
      <path d={a.intake} fill="#1d2228" opacity={0.85} />
      {a.wheels.map((w) => (
        <g key={w.cx}>
          <circle cx={w.cx} cy={w.cy} r={w.r} fill="#1b1e23" />
          <circle cx={w.cx} cy={w.cy} r={w.r * 0.64} fill="#cfd4da" stroke="#8b929c" strokeWidth={1} />
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return <line key={deg} x1={w.cx} y1={w.cy} x2={w.cx + Math.cos(rad) * w.r * 0.6} y2={w.cy + Math.sin(rad) * w.r * 0.6} stroke="#8b929c" strokeWidth={2.4} strokeLinecap="round" />;
          })}
          <circle cx={w.cx} cy={w.cy} r={w.r * 0.17} fill="#6f7680" />
        </g>
      ))}
    </svg>
  );
}

/** The studio behind a car: a light backdrop and a floor, from the website's theme colours. */
export function CarStage({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("relative overflow-hidden bg-gradient-to-b from-site-stage from-55% to-site-floor", className)}>{children}</div>;
}
