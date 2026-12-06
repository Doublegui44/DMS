"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Pause, Play, Radio, RotateCcw, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { CHANGED_EVENT } from "@/lib/client-events";
import { cn } from "@/lib/utils";
import type { MiniatureHome, SceneEffects } from "@/modules/miniature";
import { miniatureDayAction, miniatureLiveAction } from "@/app/(app)/miniature/actions";
import { CLOSE, Director, EMPTY_SNAPSHOT, OPEN, directDay, hhmm, nightAt, totalsAt } from "./engine";
import { Diorama } from "./diorama";
import { NowPlaying, Ticker } from "./ticker";

type Mode = "replay" | "live";
const SPEEDS = [1, 5, 20, 60];
const START = OPEN - 10;
const POLL_MS = 2000;
/** How long the caption keeps showing the last scene, in simulated minutes. */
const NOW_PLAYING_MINUTES = 10;
/** Above this many scenes waiting to be acted, live mode offers to skip ahead. */
const BACKLOG = 40;

/** The table the model stands on, darker as night falls. */
const stageBackground = (night: number) => `color-mix(in oklab, var(--mm-bg), var(--mm-bg-night) ${Math.round(night * 100)}%)`;

/** What the day's commands wrote so far, under the model. */
function Counters({ totals }: { totals: SceneEffects }) {
  const t = useTranslations("miniature");
  const list = [
    { key: "carsSold", value: String(totals.carsSold) },
    { key: "rosInvoiced", value: String(totals.rosInvoiced) },
    { key: "partsSold", value: formatMoney(totals.partsSoldCents, { decimals: false }) },
    { key: "cashIn", value: formatMoney(totals.cashInCents, { decimals: false }) },
    { key: "entries", value: String(totals.entries) },
  ];
  return (
    <dl className="grid grid-cols-3 gap-x-3 gap-y-2 @xl:grid-cols-5" data-testid="miniature-counters">
      {list.map((c) => (
        <div key={c.key} className="border-t-[1.5px] border-foreground pt-1.5" data-testid={`miniature-counter-${c.key}`}>
          <dt className="text-xs text-muted-foreground">{t(`counters.${c.key}`)}</dt>
          <dd className="text-base font-medium tabular-nums">{c.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The miniature dealership: the diorama, its controls and the list of scenes (D-092, D-093). */
export function Miniature({ home }: { home: MiniatureHome }) {
  const t = useTranslations("miniature");
  const [mode, setMode] = useState<Mode>("replay");
  const [date, setDate] = useState(home.day?.date ?? "");
  const [director, setDirector] = useState<Director | null>(() => (home.day ? directDay(home.cast, home.day) : null));
  const [version, setVersion] = useState(0);
  const [now, setNow] = useState(START);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(5);
  const [loading, setLoading] = useState(false);
  const [businessDate, setBusinessDate] = useState(home.businessDate);

  const tRef = useRef(START);
  const playingRef = useRef(playing);
  const speedRef = useRef(speed);
  /** `from`: when live mode started; what was written before it is not acted. */
  const live = useRef<{ cursor: string; from: string; seen: Set<string>; last: number; busy: boolean } | null>(null);
  playingRef.current = playing;
  speedRef.current = speed;

  const cast = useMemo(() => new Map(home.cast.map((c) => [c.id, c])), [home.cast]);

  // The clock: one animation frame loop; the picture repaints about 30 times a second.
  useEffect(() => {
    if (!director) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    let painted = 0;
    const frame = (ts: number) => {
      const dt = Math.min(0.25, (ts - last) / 1000);
      last = ts;
      if (playingRef.current) {
        let next = tRef.current + dt * speedRef.current;
        if (mode === "replay") {
          const end = Math.max(director.lastT, CLOSE) + 12;
          if (next >= end) {
            next = end;
            setPlaying(false);
          }
        }
        tRef.current = next;
      }
      if (ts - painted >= (reduced ? 500 : 33)) {
        painted = ts;
        setNow(tRef.current);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [director, mode]);

  const loadDay = useCallback(
    async (d: string) => {
      setLoading(true);
      const day = await miniatureDayAction(d);
      setDirector(day ? directDay(home.cast, day) : null);
      tRef.current = START;
      setNow(START);
      setPlaying(true);
      setLoading(false);
    },
    [home.cast],
  );

  const goLive = useCallback(async () => {
    setLoading(true);
    const res = await miniatureLiveAction(null);
    live.current = { cursor: res.cursor, from: res.cursor, seen: new Set(), last: 0, busy: false };
    setBusinessDate(res.businessDate);
    setDirector(new Director(home.cast, res.snapshot ?? EMPTY_SNAPSHOT, 0));
    tRef.current = 0;
    setNow(0);
    setSpeed(1);
    setPlaying(true);
    setMode("live");
    setLoading(false);
  }, [home.cast]);

  const goReplay = useCallback(() => {
    live.current = null;
    setMode("replay");
    setSpeed(5);
    if (date) void loadDay(date);
  }, [date, loadDay]);

  // Live: poll for what the DMS wrote since the cursor, and at once after an action in this tab.
  useEffect(() => {
    if (mode !== "live" || !director) return;
    let stopped = false;
    const poll = async () => {
      const st = live.current;
      if (!st || st.busy) return;
      st.busy = true;
      try {
        const res = await miniatureLiveAction(st.cursor);
        if (stopped) return;
        st.cursor = res.cursor;
        setBusinessDate(res.businessDate);
        let added = 0;
        for (const scene of res.scenes) {
          if (st.seen.has(scene.id) || scene.at <= st.from) continue;
          st.seen.add(scene.id);
          const at = Math.max(tRef.current + 0.5, st.last + 1);
          st.last = at;
          director.add(scene, at);
          added++;
        }
        if (added) setVersion((v) => v + 1);
      } finally {
        st.busy = false;
      }
    };
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, POLL_MS);
    const onChange = () => void poll();
    window.addEventListener(CHANGED_EVENT, onChange);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener(CHANGED_EVENT, onChange);
    };
  }, [mode, director]);

  const replay = mode === "replay";
  const acts = useMemo(
    () => (director ? director.acts.filter((a) => a.t <= now).sort((a, b) => b.t - a.t || (a.scene.id < b.scene.id ? 1 : -1)).slice(0, 80) : []),
    // `version` changes when live mode appends scenes to the same director.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [director, now, version],
  );
  const totals = useMemo(() => totalsAt(director?.acts ?? [], now), [director, now]);
  const backlog = director && !replay ? director.acts.filter((a) => a.t > now).length : 0;
  const night = director ? nightAt(now, director.nights, replay) : 0;
  const clock = replay ? hhmm(Math.max(OPEN, Math.min(now, CLOSE + 59))) : t("counters.live");
  // The scene being acted, while it is still fresh (a few simulated minutes).
  const current = acts[0] && now - acts[0].t < NOW_PLAYING_MINUTES ? acts[0] : null;

  if (!home.site) return <p className="text-sm text-muted-foreground">{t("noSite")}</p>;

  return (
    <div className="@container space-y-3" data-testid="miniature">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border p-0.5" role="group" aria-label={t("mode")}>
          <Button size="sm" variant={replay ? "default" : "ghost"} onClick={goReplay} disabled={loading || replay} data-testid="miniature-mode-replay">
            <History /> {t("replay")}
          </Button>
          <Button size="sm" variant={!replay ? "default" : "ghost"} onClick={goLive} disabled={loading || !replay} data-testid="miniature-mode-live">
            <Radio /> {t("live")}
          </Button>
        </div>
        {replay && (
          <select
            className="h-7 rounded-md border bg-background px-2 text-[13px]"
            value={date}
            disabled={loading || home.days.length === 0}
            onChange={(e) => {
              setDate(e.target.value);
              void loadDay(e.target.value);
            }}
            aria-label={t("day")}
            data-testid="miniature-day"
          >
            {home.days.map((d) => (
              <option key={d} value={d}>
                {formatDate(d)}
              </option>
            ))}
          </select>
        )}
        <Button size="icon-sm" variant="outline" onClick={() => setPlaying((p) => !p)} disabled={!director} aria-label={playing ? t("pause") : t("play")} data-testid="miniature-play">
          {playing ? <Pause /> : <Play />}
        </Button>
        {replay && (
          <Button
            size="icon-sm"
            variant="outline"
            onClick={() => {
              tRef.current = START;
              setNow(START);
              setPlaying(true);
            }}
            disabled={!director}
            aria-label={t("restart")}
          >
            <RotateCcw />
          </Button>
        )}
        <div className="inline-flex items-center gap-0.5 rounded-lg border p-0.5" role="group" aria-label={t("speed")}>
          {SPEEDS.map((s) => (
            <Button key={s} size="xs" variant={speed === s ? "secondary" : "ghost"} onClick={() => setSpeed(s)} data-testid={`miniature-speed-${s}`}>
              {s}×
            </Button>
          ))}
        </div>
        <span className="ml-auto text-xs text-muted-foreground" data-testid="miniature-clock">
          {replay ? `${date ? formatDate(date) : ""} · ${clock}` : t("liveStatus", { date: formatDate(businessDate) })}
        </span>
      </div>

      {replay && director && (
        <input
          type="range"
          min={START}
          max={Math.max(director.lastT, CLOSE) + 12}
          step={1}
          value={Math.min(now, Math.max(director.lastT, CLOSE) + 12)}
          onChange={(e) => {
            tRef.current = Number(e.target.value);
            setNow(tRef.current);
          }}
          className="w-full accent-primary"
          aria-label={t("scrubber")}
          data-testid="miniature-scrubber"
        />
      )}

      <div className="grid gap-3 @5xl:grid-cols-[minmax(0,1fr)_19rem] @5xl:items-start">
        <div className="space-y-3">
          <div className="miniature-stage relative overflow-hidden rounded-lg border" style={{ background: stageBackground(night) }}>
            {director ? <Diorama director={director} t={now} replay={replay} site={home.site.code} /> : <p className="p-6 text-sm text-muted-foreground">{t("noDays")}</p>}
            <div className="miniature-tilt miniature-tilt-top" aria-hidden />
            <div className="miniature-tilt miniature-tilt-bottom" aria-hidden />
            {director && (
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-md border bg-background px-2 py-0.5 text-[13px] font-medium tabular-nums" data-testid="miniature-stage-clock">
                {!replay && <span className="size-1.5 rounded-full bg-destructive" aria-hidden />}
                {clock}
                <span className="text-xs font-normal text-muted-foreground">{speed}×</span>
              </div>
            )}
            {backlog > BACKLOG && (
              <div className="absolute top-2.5 right-2.5 flex items-center gap-2 rounded-md border bg-background px-2.5 py-1 text-xs">
                {t("catchingUp", { n: backlog })}
                <button
                  type="button"
                  className="font-medium text-primary hover:underline"
                  onClick={() => {
                    tRef.current = director!.lastT;
                    setNow(tRef.current);
                  }}
                >
                  {t("skipToNow")}
                </button>
              </div>
            )}
            {current && <NowPlaying act={current} cast={cast} live={!replay} />}
            {loading && <div className="absolute inset-0 grid place-items-center bg-background/40 text-sm">…</div>}
          </div>
          {director && <Counters totals={totals} />}
        </div>
        {/* When there is room the list scrolls beside the model and its counters instead of setting their height. */}
        <div className="relative min-h-72 @5xl:min-h-0 @5xl:self-stretch">
          <Ticker acts={acts} cast={cast} live={!replay} className="@5xl:absolute @5xl:inset-0" />
        </div>
      </div>
      <p className={cn("text-xs text-muted-foreground")}>{replay ? t("replayHint", { site: home.site.name }) : t("liveHint", { site: home.site.name })}</p>
    </div>
  );
}
