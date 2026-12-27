/**
 * The watch bezel's sky, following the day's prayer times: night from Isyak,
 * dawn from Subuh, day from Syuruk, a warm afternoon from Asar, sunset at
 * Maghrib, dusk until Isyak. Each phase blends smoothly into the next.
 */

export type SkyPhase = "night" | "dawn" | "sunrise" | "day" | "afternoon" | "sunset" | "dusk";
export const SKY_PHASES: SkyPhase[] = ["night", "dawn", "sunrise", "day", "afternoon", "sunset", "dusk"];

export type SkyState = {
  /** Gradient across the ring, top → bottom (the bottom reads as the horizon). */
  top: string; mid: string; bottom: string;
  stars: number; haze: number; clouds: number; moon: number; sun: number;
};

export const SKY: Record<SkyPhase, SkyState> = {
  night: { top: "#0a1430", mid: "#0b1633", bottom: "#070b1a", stars: 1, haze: 0.18, clouds: 0, moon: 1, sun: 0 },
  dawn: { top: "#1b2350", mid: "#4f427e", bottom: "#d4925f", stars: 0.35, haze: 0.04, clouds: 0, moon: 0.45, sun: 0 },
  sunrise: { top: "#3e64a3", mid: "#9a8cb5", bottom: "#f0b67a", stars: 0, haze: 0, clouds: 0.3, moon: 0, sun: 0.7 },
  day: { top: "#1d5ea6", mid: "#3a7cc0", bottom: "#6fa4d6", stars: 0, haze: 0, clouds: 0.55, moon: 0, sun: 1 },
  afternoon: { top: "#2a64a6", mid: "#9a9a8e", bottom: "#e7b56c", stars: 0, haze: 0, clouds: 0.35, moon: 0, sun: 0.9 },
  sunset: { top: "#2c3270", mid: "#b2607e", bottom: "#ef8f4f", stars: 0.05, haze: 0, clouds: 0.15, moon: 0, sun: 0.7 },
  dusk: { top: "#121a42", mid: "#2f2c66", bottom: "#6e4874", stars: 0.6, haze: 0.08, clouds: 0, moon: 0.8, sun: 0 },
};

/** Today's times ("HH:MM", Malaysia) used to place the phases. */
export type SkyTimes = { fajr: string; syuruk: string; asr: string; maghrib: string; isha: string };

/** Typical Kuala Lumpur times, used until the timetable has loaded. */
export const DEFAULT_SKY_TIMES: SkyTimes = { fajr: "05:55", syuruk: "07:10", asr: "16:20", maghrib: "19:20", isha: "20:35" };

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return h * 60 + m;
};

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Blend two #rrggbb colours (t from 0 to 1). */
export function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hex(a), [r2, g2, b2] = hex(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${m(r1, r2)}${m(g1, g2)}${m(b1, b2)}`;
}

function mix(a: SkyState, b: SkyState, t: number): SkyState {
  const n = (x: number, y: number) => x + (y - x) * t;
  return {
    top: mixHex(a.top, b.top, t), mid: mixHex(a.mid, b.mid, t), bottom: mixHex(a.bottom, b.bottom, t),
    stars: n(a.stars, b.stars), haze: n(a.haze, b.haze), clouds: n(a.clouds, b.clouds), moon: n(a.moon, b.moon), sun: n(a.sun, b.sun),
  };
}

/** The sky at `minute` (minutes since midnight, Malaysia) for the given prayer times. */
export function skyAt(minute: number, times: SkyTimes = DEFAULT_SKY_TIMES): SkyState {
  const F = toMin(times.fajr), S = toMin(times.syuruk), A = toMin(times.asr), M = toMin(times.maghrib), I = toMin(times.isha);
  // Keyframes through the day; between two keyframes the sky blends.
  const keys: [number, SkyState][] = [
    [F, SKY.night],
    [(F + S) / 2, SKY.dawn],
    [S, SKY.sunrise],
    [S + 60, SKY.day],
    [A, SKY.day],
    [(A + M) / 2, SKY.afternoon],
    [M, SKY.sunset],
    [(M + I) / 2, SKY.dusk],
    [I, SKY.night],
  ];
  if (minute < F || minute >= I) return SKY.night;
  for (let i = 1; i < keys.length; i++) {
    const [m1, s1] = keys[i - 1]!, [m2, s2] = keys[i]!;
    if (minute < m2) return mix(s1, s2, m2 === m1 ? 1 : (minute - m1) / (m2 - m1));
  }
  return SKY.night;
}

/** Lit fraction of the moon (0 new → 1 full) and whether it is waxing, from the Hijri day. */
export function moonPhase(hijriDay: number): { lit: number; waxing: boolean } {
  const age = Math.min(Math.max(hijriDay, 0), 29.53);
  return { lit: (1 - Math.cos((2 * Math.PI * age) / 29.53)) / 2, waxing: age < 29.53 / 2 };
}
