import { createContext, useContext, useEffect, useState } from "react";

import { DEFAULT_SKY_TIMES, SKY, SKY_PHASES, moonPhase, skyAt, type SkyPhase, type SkyState, type SkyTimes } from "@/lib/watch-sky";

/**
 * MAQAMY watch face (original design): polished gold case, black engraved bezel, champagne sunburst dial,
 * two black sub-dials (Makkah time · Hijri day), a one-minute tourbillon at 6
 * that shows the running seconds, and gold
 * sword hands. Shows Malaysia time. The metal follows the hour: white gold
 * (7–13), rose gold (14–22), yellow gold otherwise.
 */

const C = 200;
/** Tourbillon aperture: outer radius and centre (y) on the dial. */
const TB_R = 47;
const TB_Y = C + 68;
const rad = (deg: number) => (deg * Math.PI) / 180;
const pt = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.sin(rad(deg)), cy - r * Math.cos(rad(deg))] as const;


/* ---------- Metal themes ---------- */

type Palette = Record<"p1" | "p2" | "p3" | "p4" | "p5" | "d1" | "d2" | "d3" | "accent" | "accent2" | "bright" | "edge" | "edge2" | "ray" | "text" | "ink" | "rim" | "shadow" | "glow" | "light", string>;
export type WatchMetal = "white" | "rose" | "yellow";

const PALETTES: Record<WatchMetal, Palette> = {
  yellow: {
    p1: "#fbeab6", p2: "#d8b25d", p3: "#9c7428", p4: "#e2c06d", p5: "#8a6420",
    d1: "#f4e2ae", d2: "#dcc17c", d3: "#a9853f",
    accent: "#e9cf8a", accent2: "#d9b867", bright: "#f1d98f",
    edge: "#6f4f17", edge2: "#7a5a1e", ray: "#6d5220", text: "#3a2c10", ink: "#1a1407",
    rim: "#fff3cf", shadow: "#1d1404", glow: "#fff1c4", light: "#fff8e1",
  },
  white: {
    p1: "#ffffff", p2: "#d3d7dd", p3: "#959ba4", p4: "#e7e9ee", p5: "#80868f",
    d1: "#f7f8fa", d2: "#e2e5e9", d3: "#b3b8c0",
    accent: "#e9ecf1", accent2: "#cfd4db", bright: "#f5f7fa",
    edge: "#5c6169", edge2: "#686d76", ray: "#7b8089", text: "#363a40", ink: "#15171a",
    rim: "#ffffff", shadow: "#101216", glow: "#ffffff", light: "#f3f7ff",
  },
  rose: {
    p1: "#fde4d8", p2: "#dfa28a", p3: "#a5624b", p4: "#eebda7", p5: "#8c513e",
    d1: "#f8e2d8", d2: "#e9c1b0", d3: "#ba8673",
    accent: "#f3cbb8", accent2: "#e2ab95", bright: "#f8d9ca",
    edge: "#6c3929", edge2: "#7b4332", ray: "#7a4a3b", text: "#4a2a20", ink: "#24130e",
    rim: "#ffeae0", shadow: "#20100b", glow: "#ffe8dd", light: "#fff2eb",
  },
};

/** Metal by the hour in Malaysia: 7–13 white gold, 14–22 rose gold, otherwise yellow gold. */
export function metalForHour(h: number): WatchMetal {
  if (h >= 7 && h <= 13) return "white";
  if (h >= 14 && h <= 22) return "rose";
  return "yellow";
}

const WatchPalette = createContext<Palette>(PALETTES.yellow);

type Time = { h: number; m: number; s: number; ms: number };

function timeIn(date: Date, timeZone: string): Time {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(date).map((x) => [x.type, x.value]));
  return { h: Number(p["hour"]) % 24, m: Number(p["minute"]), s: Number(p["second"]), ms: date.getMilliseconds() };
}

/** Sword hand with a black inlay, pointing up before rotation. */
function SwordHand({ deg, length, width, tail, shadow }: { deg: number; length: number; width: number; tail: number; shadow: string }) {
  const P = useContext(WatchPalette);
  const w = width / 2;
  return (
    <g transform={`rotate(${deg} ${C} ${C})`} filter={`url(#${shadow})`}>
      <path d={`M${C} ${C - length} L${C + w} ${C - length + 18} L${C + w * 0.8} ${C + tail} L${C - w * 0.8} ${C + tail} L${C - w} ${C - length + 18} Z`} fill="url(#mw-polish)" stroke={P.edge2} strokeWidth="0.6" />
      <path d={`M${C} ${C - length + 12} L${C + w * 0.42} ${C - length + 24} L${C + w * 0.3} ${C - 14} L${C - w * 0.3} ${C - 14} L${C - w * 0.42} ${C - length + 24} Z`} fill="#141414" />
    </g>
  );
}

function SubDial({ cx, cy, label, children }: { cx: number; cy: number; label: string; children: React.ReactNode }) {
  const P = useContext(WatchPalette);
  return (
    <g>
      <circle cx={cx} cy={cy} r="33" fill="url(#mw-sub)" stroke="url(#mw-polish)" strokeWidth="1.8" />
      {[26, 20, 14].map((r) => <circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke="#ffffff" strokeOpacity="0.05" />)}
      <text x={cx} y={cy + 17} textAnchor="middle" fontSize="5" letterSpacing="1.2" fill={P.accent2}>{label}</text>
      {children}
    </g>
  );
}

function SubHand({ cx, cy, deg, length, width = 1.6 }: { cx: number; cy: number; deg: number; length: number; width?: number }) {
  const P = useContext(WatchPalette);
  return (
    <g transform={`rotate(${deg} ${cx} ${cy})`}>
      <rect x={cx - width / 2} y={cy - length} width={width} height={length + 5} rx={width / 2} fill={P.accent} />
      <circle cx={cx} cy={cy} r="2.6" fill="url(#mw-polish)" />
    </g>
  );
}

/**
 * Open-worked one-minute tourbillon: the cage turns once a minute (its arrow
 * reads the seconds on the outer ring) while the balance wheel swings inside.
 * Both run as CSS animations, so they stay smooth between the 1 s clock ticks.
 */
function Tourbillon({ cx, cy, startSec }: { cx: number; cy: number; startSec: number }) {
  const P = useContext(WatchPalette);
  // Fix the start offset once, so later re-renders don't restart the animation.
  const [delay] = useState(() => -startSec);
  const origin = { transformOrigin: `${cx}px ${cy}px`, transformBox: "view-box" as const };
  const arm = (deg: number) => {
    const [x1, y1] = pt(cx, cy, 5, deg - 22), [x2, y2] = pt(cx, cy, 5, deg + 22);
    const [x3, y3] = pt(cx, cy, 21, deg + 9), [x4, y4] = pt(cx, cy, 21, deg - 9);
    return `M${x1} ${y1} Q${pt(cx, cy, 13, deg)[0]} ${pt(cx, cy, 13, deg)[1]} ${x4} ${y4} L${x3} ${y3} Q${pt(cx, cy, 13, deg)[0]} ${pt(cx, cy, 13, deg)[1]} ${x2} ${y2} Z`;
  };
  // Hairspring: a tight spiral.
  const spring = Array.from({ length: 120 }, (_, i) => {
    const a = i * 12, r = 2 + i * 0.06;
    const [x, y] = pt(cx, cy, r, a);
    return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(" ");
  return (
    <g>
      <style>{`
        @keyframes mw-cage { to { transform: rotate(360deg); } }
        @keyframes mw-balance { from { transform: rotate(-220deg); } to { transform: rotate(220deg); } }
        .mw-cage { animation: mw-cage 60s linear infinite; }
        .mw-balance { animation: mw-balance 0.42s cubic-bezier(0.45,0,0.55,1) infinite alternate; }
        @media (prefers-reduced-motion: reduce) { .mw-balance { animation: none; } }
      `}</style>
      {/* Aperture: polished chamfer, dark movement plate with circular graining */}
      <circle cx={cx} cy={cy} r="35" fill="url(#mw-polish)" />
      <circle cx={cx} cy={cy} r="33" fill="url(#mw-sub)" />
      {[29, 26, 23, 20, 17].map((r) => <circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke="#ffffff" strokeOpacity="0.045" strokeWidth="1.4" />)}
      {/* Seconds ring */}
      {Array.from({ length: 60 }, (_, i) => {
        const long = i % 5 === 0;
        const [x1, y1] = pt(cx, cy, 32, i * 6), [x2, y2] = pt(cx, cy, long ? 28.5 : 30.3, i * 6);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={P.accent} strokeOpacity={long ? 0.95 : 0.6} strokeWidth={long ? 0.9 : 0.45} />;
      })}

      <g className="mw-cage" style={{ ...origin, animationDelay: `${delay}s` }}>
        {/* Balance wheel with screws, spokes and blued hairspring */}
        <g className="mw-balance" style={origin}>
          <circle cx={cx} cy={cy} r="14" fill="none" stroke="url(#mw-polish)" strokeWidth="2.4" />
          {[0, 90, 180, 270].map((d) => {
            const [x, y] = pt(cx, cy, 14, d + 45);
            const [sx, sy] = pt(cx, cy, 13, d);
            return (
              <g key={d}>
                <line x1={cx} y1={cy} x2={sx} y2={sy} stroke={P.p2} strokeWidth="1.1" />
                <circle cx={x} cy={y} r="1.5" fill={P.bright} stroke={P.edge} strokeWidth="0.3" />
              </g>
            );
          })}
        </g>
        <path d={spring} fill="none" stroke="#5b7fb8" strokeWidth="0.45" opacity="0.9" />
        {/* Cage: ring and three polished arms */}
        <circle cx={cx} cy={cy} r="21.5" fill="none" stroke="url(#mw-polish)" strokeWidth="1.6" />
        {[0, 120, 240].map((d) => <path key={d} d={arm(d)} fill="url(#mw-polish)" stroke={P.edge} strokeWidth="0.3" />)}
        {[120, 240].map((d) => { const [x, y] = pt(cx, cy, 17, d); return <circle key={d} cx={x} cy={y} r="1.2" fill="#a8123a" />; })}
        {/* Seconds arrow on the cage */}
        {(() => { const [tx, ty] = pt(cx, cy, 28, 0), [lx, ly] = pt(cx, cy, 23, -5), [rx, ry] = pt(cx, cy, 23, 5); return <path d={`M${tx} ${ty} L${lx} ${ly} L${rx} ${ry} Z`} fill={P.bright} />; })()}
        {/* Centre jewel in a gold chaton */}
        <circle cx={cx} cy={cy} r="4.6" fill="url(#mw-polish)" stroke={P.edge} strokeWidth="0.4" />
        <circle cx={cx} cy={cy} r="2.1" fill="#b0123a" />
        <circle cx={cx - 0.6} cy={cy - 0.7} r="0.6" fill="#ffffff" opacity="0.7" />
      </g>
    </g>
  );
}

/** Small seeded random generator, so the stars sit in the same places on server and browser. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stars scattered in the bezel ring: tiny dots that twinkle at random, a few with a sparkle. */
const STARS = (() => {
  const rnd = seeded(1447);
  return Array.from({ length: 110 }, (_, i) => {
    const a = rnd() * 360;
    const r = 150.5 + rnd() * 19.5;
    const [x, y] = pt(C, C, r, a);
    const big = i % 13 === 0;
    return {
      x: +x.toFixed(2), y: +y.toFixed(2),
      size: big ? 0.95 : 0.3 + rnd() * 0.5,
      dur: +(2 + rnd() * 4).toFixed(2),
      delay: +(-rnd() * 6).toFixed(2),
      big,
    };
  });
})();

/** Soft clouds that drift with the sky (angle on the ring, size). */
const CLOUDS = (() => {
  const rnd = seeded(733);
  return Array.from({ length: 7 }, () => ({ a: rnd() * 360, r: 155 + rnd() * 9, w: 9 + rnd() * 7 }));
})();

/** Moon on the bezel at `deg` (it travels with the hour hand), lit to the real phase from the Hijri day. */
function Moon({ day, opacity, deg }: { day: number; opacity: number; deg: number }) {
  const [x, y] = pt(C, C, 160, deg);
  const r = 7.5;
  const { lit, waxing } = moonPhase(day);
  const rx = r * Math.abs(1 - 2 * lit);
  const top = `${x} ${y - r}`, bottom = `${x} ${y + r}`;
  const litPath = waxing
    ? `M${top} A${r} ${r} 0 0 1 ${bottom} A${rx} ${r} 0 0 ${lit < 0.5 ? 0 : 1} ${top} Z`
    : `M${top} A${r} ${r} 0 0 0 ${bottom} A${rx} ${r} 0 0 ${lit < 0.5 ? 1 : 0} ${top} Z`;
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={r * 2.2} fill="#fff6dc" opacity={0.12 + 0.18 * lit} filter="url(#mw-haze)" />
      {/* Earthshine: the dark part of the moon, faintly visible */}
      <circle cx={x} cy={y} r={r} fill="#3a4670" opacity="0.55" />
      <path d={litPath} fill="#fbf1d2" />
    </g>
  );
}

/**
 * The sky in the bezel, following the day: night with twinkling stars and the
 * moon, dawn, a clear day with the sun and drifting clouds, a warm afternoon,
 * sunset and dusk. The stars and clouds turn slowly, in a seamless loop.
 */
function Sky({ sky, hijriDay, hourDeg }: { sky: SkyState; hijriDay: number | null; hourDeg: number }) {
  // The sun (by day) and moon (by night) ride the bezel in line with the hour hand.
  const [sx, sy] = pt(C, C, 160, hourDeg);
  return (
    <g pointerEvents="none">
      <style>{`
        @keyframes mw-twinkle { 0%, 100% { opacity: 0.15; } 50% { opacity: 1; } }
        @keyframes mw-sky { to { transform: rotate(360deg); } }
        .mw-star { animation: mw-twinkle var(--d) ease-in-out infinite; animation-delay: var(--w); }
        .mw-sky { animation: mw-sky 240s linear infinite; transform-origin: ${C}px ${C}px; transform-box: view-box; }
        @media (prefers-reduced-motion: reduce) { .mw-star, .mw-sky { animation: none; } }
      `}</style>
      <defs>
        <linearGradient id="mw-skygrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} /><stop offset="0.5" stopColor={sky.mid} /><stop offset="1" stopColor={sky.bottom} />
        </linearGradient>
        <radialGradient id="mw-ringshade" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.86" stopColor="#000000" stopOpacity="0.35" />
          <stop offset="0.93" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.45" />
        </radialGradient>
        <filter id="mw-haze" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id="mw-cloud" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <mask id="mw-ring"><circle cx={C} cy={C} r="172" fill="#fff" /><circle cx={C} cy={C} r="148" fill="#000" /></mask>
      </defs>
      <g mask="url(#mw-ring)">
        <circle cx={C} cy={C} r="172" fill="url(#mw-skygrad)" opacity="0.92" />
        {sky.sun > 0.01 ? (
          <g opacity={sky.sun}>
            <circle cx={sx} cy={sy} r="16" fill="#fff1c2" opacity="0.35" filter="url(#mw-haze)" />
            <circle cx={sx} cy={sy} r="5.5" fill="#fff6d8" />
          </g>
        ) : null}
        {sky.moon > 0.01 && hijriDay ? <Moon day={hijriDay} opacity={sky.moon} deg={hourDeg} /> : null}
        <g className="mw-sky">
          {sky.haze > 0.005 ? (
            <g opacity={sky.haze / 0.18}>
              {/* Faint milky haze */}
              <ellipse cx={C - 120} cy={C - 95} rx="40" ry="14" transform={`rotate(-38 ${C - 120} ${C - 95})`} fill="#6f86c9" opacity="0.18" filter="url(#mw-haze)" />
              <ellipse cx={C + 125} cy={C + 90} rx="44" ry="13" transform={`rotate(-38 ${C + 125} ${C + 90})`} fill="#8b74c4" opacity="0.14" filter="url(#mw-haze)" />
            </g>
          ) : null}
          {sky.clouds > 0.01 ? (
            <g opacity={sky.clouds} filter="url(#mw-cloud)">
              {CLOUDS.map((c, i) => {
                const [x, y] = pt(C, C, c.r, c.a);
                return (
                  <g key={i} transform={`rotate(${c.a + 90} ${x} ${y})`}>
                    <ellipse cx={x} cy={y} rx={c.w} ry={c.w * 0.32} fill="#ffffff" />
                    <ellipse cx={x - c.w * 0.3} cy={y - c.w * 0.18} rx={c.w * 0.45} ry={c.w * 0.3} fill="#ffffff" />
                    <ellipse cx={x + c.w * 0.25} cy={y - c.w * 0.22} rx={c.w * 0.38} ry={c.w * 0.28} fill="#ffffff" />
                  </g>
                );
              })}
            </g>
          ) : null}
          {sky.stars > 0.01 ? (
            <g opacity={sky.stars}>
              {STARS.map((st, i) => (
                <g key={i} className="mw-star" style={{ ["--d" as string]: `${st.dur}s`, ["--w" as string]: `${st.delay}s` }}>
                  <circle cx={st.x} cy={st.y} r={st.size} fill={i % 4 === 0 ? "#fde9b4" : "#ffffff"} />
                  {st.big ? (
                    <path d={`M${st.x - 3} ${st.y} H${st.x + 3} M${st.x} ${st.y - 3} V${st.y + 3}`} stroke="#ffffff" strokeWidth="0.35" strokeLinecap="round" opacity="0.85" />
                  ) : null}
                </g>
              ))}
            </g>
          ) : null}
        </g>
        <circle cx={C} cy={C} r="172" fill="url(#mw-ringshade)" />
      </g>
    </g>
  );
}

/**
 * A raised, domed glass lens: soft shadow beneath, dark rim, a highlight on the
 * side facing the light (`lightDeg`, clockwise from 12 o'clock) and a bright
 * caustic on the opposite side, so the reflection follows the seconds-hand light.
 */
function GlassBubble({ id, cx, cy, r, lightDeg = -36 }: { id: string; cx: number; cy: number; r: number; lightDeg?: number }) {
  const L = lightDeg;
  const [ax, ay] = pt(cx, cy, r - 2.5, L + 127), [bx, by] = pt(cx, cy, r - 2.5, L + 233);
  const [hx, hy] = pt(cx, cy, r * 0.5, L);
  const [sx, sy] = pt(cx, cy, r * 0.62, L + 62);
  return (
    <g pointerEvents="none">
      <defs>
        <radialGradient id={`${id}-g`} cx={0.5 + 0.15 * Math.sin(rad(L))} cy={0.5 - 0.2 * Math.cos(rad(L))} r="0.78">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.38" />
          <stop offset="0.28" stopColor="#ffffff" stopOpacity="0.1" />
          <stop offset="0.62" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.9" stopColor="#000000" stopOpacity="0.12" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.32" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#000000" strokeOpacity="0.01" strokeWidth="0.5" filter={`url(#${id})`} />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-g)`} />
      <circle cx={cx} cy={cy} r={r - 0.6} fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="0.7" />
      <ellipse cx={hx} cy={hy} rx={r * 0.42} ry={r * 0.2} transform={`rotate(${L} ${hx} ${hy})`} fill="url(#mw-bubble-spec)" opacity="0.75" />
      <circle cx={sx} cy={sy} r={r * 0.05} fill="#ffffff" opacity="0.7" />
      <path d={`M${ax} ${ay} A${r - 2.5} ${r - 2.5} 0 0 1 ${bx} ${by}`} fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
}

export function MaqamyWatch({ now, hijriDay, label, skyTimes }: { now: Date; hijriDay: number | null; label: string; skyTimes?: SkyTimes | null }) {
  const my0 = timeIn(now, "Asia/Kuala_Lumpur");
  // `?watch=white|rose|yellow` previews a metal; otherwise it follows the hour.
  // `?sky=night|dawn|sunrise|day|afternoon|sunset|dusk` previews a sky.
  const [preview, setPreview] = useState<WatchMetal | null>(null);
  const [skyPreview, setSkyPreview] = useState<SkyPhase | null>(null);
  const [moonDay, setMoonDay] = useState<number | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const w = q.get("watch"), k = q.get("sky");
    if (w === "white" || w === "rose" || w === "yellow") setPreview(w);
    if (SKY_PHASES.includes(k as SkyPhase)) setSkyPreview(k as SkyPhase);
    const md = Number(q.get("moon"));
    if (md >= 1 && md <= 30) setMoonDay(md);
  }, []);
  const sky = skyPreview ? SKY[skyPreview] : skyAt(my0.h * 60 + my0.m + my0.s / 60, skyTimes ?? DEFAULT_SKY_TIMES);
  const P = PALETTES[preview ?? metalForHour(my0.h)];
  const my = my0;
  const mk = timeIn(now, "Asia/Riyadh");
  const hourDeg = (my.h % 12) * 30 + my.m / 2;
  const minDeg = my.m * 6 + my.s / 10;
  const secDeg = (my.s + my.ms / 1000) * 6;

  // The seconds hand is a soft (50%) light source: the light sits along it, and
  // the hands and glass domes cast shadows on the side away from it.
  const sd = rad(secDeg);
  const light = [C + 78 * Math.sin(sd), C - 78 * Math.cos(sd)] as const;
  const away = (x: number, y: number, len: number) => {
    let vx = x - light[0], vy = y - light[1];
    const n = Math.hypot(vx, vy) || 1;
    vx /= n; vy /= n;
    return [vx * len, vy * len] as const;
  };
  /** World-space offset turned into a rotated hand's own coordinates. */
  const local = ([dx, dy]: readonly [number, number], deg: number) => {
    const a = rad(-deg);
    return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)] as const;
  };
  /** Direction from a point to the light, clockwise from 12 o'clock. */
  const towards = (x: number, y: number) => (Math.atan2(light[0] - x, -(light[1] - y)) * 180) / Math.PI;
  const centreAway = [-Math.sin(sd) * 4.5, Math.cos(sd) * 4.5] as const;
  const shadows: { id: string; d: readonly [number, number]; blur: number }[] = [
    { id: "mw-sh-hour", d: local(centreAway, hourDeg), blur: 1.8 },
    { id: "mw-sh-min", d: local(centreAway, minDeg), blur: 1.8 },
    { id: "mw-sh-mk", d: away(C - 64, C, 3.5), blur: 2.4 },
    { id: "mw-sh-hj", d: away(C + 64, C, 3.5), blur: 2.4 },
    { id: "mw-sh-tb", d: away(C, TB_Y, 3), blur: 2.2 },
  ];

  return (
    <WatchPalette.Provider value={P}>
    <div className="mx-auto aspect-square w-full max-w-[22rem]">
      <svg viewBox="0 0 410 400" className="h-full w-full overflow-visible" role="img" aria-label={label}>
        <defs>
          <linearGradient id="mw-polish" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={P.p1} /><stop offset="0.28" stopColor={P.p2} /><stop offset="0.5" stopColor={P.p3} /><stop offset="0.72" stopColor={P.p4} /><stop offset="1" stopColor={P.p5} />
          </linearGradient>
          <radialGradient id="mw-dial" cx="0.42" cy="0.38" r="0.75">
            <stop offset="0" stopColor={P.d1} /><stop offset="0.45" stopColor={P.d2} /><stop offset="1" stopColor={P.d3} />
          </radialGradient>
          <radialGradient id="mw-sub" cx="0.4" cy="0.35" r="0.8">
            <stop offset="0" stopColor="#2b2b2b" /><stop offset="1" stopColor="#0a0a0a" />
          </radialGradient>
          <linearGradient id="mw-bezel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a2a2a" /><stop offset="0.5" stopColor="#0c0c0c" /><stop offset="1" stopColor="#1c1c1c" />
          </linearGradient>
          <linearGradient id="mw-glare" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.32" /><stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <filter id="mw-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="1.5" dy="2.5" stdDeviation="1.6" floodColor="#000" floodOpacity="0.45" /></filter>
          <filter id="mw-case" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="10" stdDeviation="9" floodColor="#000" floodOpacity="0.55" /></filter>
          <clipPath id="mw-dial-clip"><circle cx={C} cy={C} r="140" /></clipPath>
          {/* Glass: domed "bubble" lenses over the sub-dials, and the main crystal */}
          <linearGradient id="mw-bubble-spec" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="mw-crystal" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.82" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="0.96" stopColor="#ffffff" stopOpacity="0.08" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.18" />
          </radialGradient>
          {shadows.map((f) => (
            <filter key={f.id} id={f.id} x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx={f.d[0].toFixed(2)} dy={f.d[1].toFixed(2)} stdDeviation={f.blur} floodColor={P.shadow} floodOpacity="0.5" />
            </filter>
          ))}
          <filter id="mw-glow" x="-200%" y="-10%" width="500%" height="120%">
            <feGaussianBlur stdDeviation="2.4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <radialGradient id="mw-light" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={P.light} stopOpacity="0.5" /><stop offset="1" stopColor={P.light} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Case */}
        <circle cx={C} cy={C} r="184" fill="url(#mw-polish)" filter="url(#mw-case)" />
        <circle cx={C} cy={C} r="178" fill="none" stroke={P.rim} strokeOpacity="0.5" strokeWidth="1" />

        {/* Black bezel, engraved in gold */}
        <circle cx={C} cy={C} r="172" fill="url(#mw-bezel)" />
        <Sky sky={sky} hijriDay={moonDay ?? hijriDay} hourDeg={hourDeg} />
        {Array.from({ length: 60 }, (_, i) => {
          const d = i * 6;
          if (i % 5 === 0) return null;
          const [x1, y1] = pt(C, C, 168, d); const [x2, y2] = pt(C, C, 163, d);
          return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} stroke={P.accent2} strokeWidth="0.8" strokeOpacity="0.7" />;
        })}
        {Array.from({ length: 12 }, (_, i) => {
          const n = i * 5;
          const d = n * 6;
          if (n === 0) {
            const [x, y] = pt(C, C, 158, 0);
            return <path key="tri" d={`M${x - 7} ${y - 6} L${x + 7} ${y - 6} L${x} ${y + 6} Z`} fill={P.accent} />;
          }
          const [x, y] = pt(C, C, 157, d);
          return <text key={n} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="15" fill={P.accent} className="font-display" transform={`rotate(${d > 90 && d < 270 ? d + 180 : d} ${x} ${y})`}>{String(n).padStart(2, "0")}</text>;
        })}
        <circle cx={C} cy={C} r="146" fill="none" stroke="url(#mw-polish)" strokeWidth="5" />

        {/* Champagne sunburst dial */}
        <circle cx={C} cy={C} r="140" fill="url(#mw-dial)" />
        <g clipPath="url(#mw-dial-clip)" opacity="0.18">
          {Array.from({ length: 120 }, (_, i) => { const [x, y] = pt(C, C, 140, i * 3); return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke={i % 2 ? "#ffffff" : P.ray} strokeWidth="0.6" />; })}
        </g>
        {/* Minute track */}
        {Array.from({ length: 300 }, (_, i) => {
          const d = i * 1.2;
          const major = i % 25 === 0, minute = i % 5 === 0;
          const [x1, y1] = pt(C, C, 137, d); const [x2, y2] = pt(C, C, major ? 128 : minute ? 131 : 134, d);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={P.text} strokeWidth={major ? 1.4 : minute ? 0.9 : 0.4} strokeOpacity={minute ? 0.9 : 0.5} />;
        })}

        {/* Applied hour batons (sub-dials sit at 3, 6 and 9) */}
        {Array.from({ length: 12 }, (_, i) => {
          if (i === 3 || i === 6 || i === 9) return null;
          const d = i * 30;
          const pair = i === 0;
          return (
            <g key={i} transform={`rotate(${d} ${C} ${C})`} filter="url(#mw-shadow)">
              {(pair ? [-6, 6] : [0]).map((dx) => (
                <g key={dx}>
                  <rect x={C + dx - 3.5} y={C - 124} width="7" height="26" rx="1.2" fill="url(#mw-polish)" stroke={P.edge2} strokeWidth="0.5" />
                  <rect x={C + dx - 1.3} y={C - 121} width="2.6" height="20" rx="1" fill="#141414" />
                </g>
              ))}
            </g>
          );
        })}

        {/* Soft light cast on the dial along the seconds hand */}
        <g clipPath="url(#mw-dial-clip)" pointerEvents="none">
          <ellipse cx={C} cy={C - 70} rx="26" ry="78" fill="url(#mw-light)" transform={`rotate(${secDeg} ${C} ${C})`} style={{ mixBlendMode: "screen" }} />
        </g>

        {/* Dial text */}
        {/* Brand mark, centred in the open space between 12 o'clock and the sub-dials */}
        <text x={C + 3} y={C - 57} textAnchor="middle" fontSize="15" letterSpacing="4.5" fill={P.ink} className="font-display">
          MAQAMY<tspan fontSize="4.5" letterSpacing="0.3" dy="-7.5" fontFamily="Georgia, serif">TM</tspan>
        </text>
        {/* Under the brand mark */}
        <text x={C} y={C - 46} textAnchor="middle" fontSize="5" letterSpacing="2" fill={P.text}>MADE IN MALAYSIA</text>

        {/* Sub-dial 9: Makkah time */}
        <SubDial cx={C - 64} cy={C} label="MAKKAH">
          {Array.from({ length: 12 }, (_, i) => { const [x1, y1] = pt(C - 64, C, 30, i * 30); const [x2, y2] = pt(C - 64, C, i % 3 === 0 ? 24 : 27, i * 30); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={P.accent} strokeWidth={i % 3 === 0 ? 1.4 : 0.7} />; })}
          <SubHand cx={C - 64} cy={C} deg={(mk.h % 12) * 30 + mk.m / 2} length={15} width={2.4} />
          <SubHand cx={C - 64} cy={C} deg={mk.m * 6} length={24} />
        </SubDial>

        {/* Sub-dial 3: Hijri day of month (1–30) */}
        <SubDial cx={C + 64} cy={C} label="HIJRI">
          {[10, 20, 30].map((n) => {
            const d = (n / 30) * 360;
            const [x, y] = pt(C + 64, C, 22, d);
            return <text key={n} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="6" fill={P.accent}>{n}</text>;
          })}
          {Array.from({ length: 30 }, (_, i) => { const d = (i / 30) * 360; const [x1, y1] = pt(C + 64, C, 30, d); const [x2, y2] = pt(C + 64, C, 28, d); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={P.accent} strokeWidth="0.6" />; })}
          {hijriDay ? <SubHand cx={C + 64} cy={C} deg={(hijriDay / 30) * 360} length={24} /> : null}
        </SubDial>

        {/* Aperture at 6: a one-minute tourbillon; its cage pointer shows the seconds. */}
        {/* Drawn at its own scale (nested viewport), enlarged to about a quarter of the watch. */}
        <svg x={C - TB_R} y={TB_Y - TB_R} width={TB_R * 2} height={TB_R * 2} viewBox={`${C - 35} ${C + 29} 70 70`} overflow="visible">
          <Tourbillon cx={C} cy={C + 64} startSec={my.s + my.ms / 1000} />
          <GlassBubble id="mw-sh-tb" cx={C} cy={C + 64} r={35} lightDeg={towards(C, TB_Y)} />
          </svg>

        {/* Domed glass bubbles over the two sub-dials and the tourbillon */}
        <GlassBubble id="mw-sh-mk" cx={C - 64} cy={C} r={34} lightDeg={towards(C - 64, C)} />
        <GlassBubble id="mw-sh-hj" cx={C + 64} cy={C} r={34} lightDeg={towards(C + 64, C)} />

        {/* Main hands (Malaysia time) */}
        <SwordHand deg={hourDeg} length={84} width={11} tail={14} shadow="mw-sh-hour" />
        <SwordHand deg={minDeg} length={124} width={8.5} tail={18} shadow="mw-sh-min" />
        {/* Seconds hand: the light source, so it glows instead of casting a shadow */}
        <g transform={`rotate(${secDeg} ${C} ${C})`}>
          <rect x={C - 0.8} y={C - 134} width="1.6" height="160" fill={P.glow} filter="url(#mw-glow)" opacity="0.9" />
          <rect x={C - 2.4} y={C + 10} width="4.8" height="18" rx="2.4" fill="url(#mw-polish)" />
        </g>
        <circle cx={C} cy={C} r="7" fill="url(#mw-polish)" stroke={P.edge} strokeWidth="0.6" />
        <circle cx={C} cy={C} r="2.2" fill="#141414" />

        {/* Sapphire crystal: edge depth, rim light and reflections */}
        <circle cx={C} cy={C} r="146" fill="url(#mw-crystal)" />
        <path d={`M${C + 102} ${C + 104} A146 146 0 0 1 ${C + 40} ${C + 140}`} fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
        <path d={`M${C - 138} ${C - 30} A141 141 0 0 1 ${C - 30} ${C - 138}`} fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" />
        {/* Crystal reflection */}
        <path d={`M${C - 128} ${C - 40} A140 140 0 0 1 ${C + 40} ${C - 128} A190 190 0 0 0 ${C - 128} ${C - 40} Z`} fill="url(#mw-glare)" />
      </svg>
    </div>
    </WatchPalette.Provider>
  );
}
