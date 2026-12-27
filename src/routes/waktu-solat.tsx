import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { MaqamyWatch } from "@/components/maqamy/maqamy-watch";
import { PrayerAppShell } from "@/components/maqamy/prayer-app-shell";
import { useLang } from "@/lib/i18n";
import { usePrayerWeek, useZone } from "@/lib/use-prayer-week";
import {
  HOLY_CITIES, PRAYER_LABELS, formatHijri, malaysiaDate, momentOf, nextPrayer, type PrayerKey,
} from "@/lib/waktu-solat";

export const Route = createFileRoute("/waktu-solat")({
  head: () => ({ meta: [
    { title: "Waktu Solat — MAQAMY" },
    { name: "description", content: "Today's prayer times for your area in Malaysia, with a live clock and countdown to the next prayer." },
    { property: "og:title", content: "Waktu Solat — MAQAMY" },
    { property: "og:description", content: "Today's prayer times, a live clock and the next prayer." },
  ] }),
  component: WatchPage,
});

/** Prayer names stay in Malay in both languages, as in the MAQAMY app. */
const GRID: PrayerKey[] = ["fajr", "syuruk", "dhuhr", "asr", "maghrib", "isha"];

function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const id = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(id); }, []);
  return now;
}

/** Wall-clock parts of `date` in a time zone. */
function partsIn(date: Date, timeZone: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(date).map((x) => [x.type, x.value]));
  return { h: Number(p["hour"]) % 24, m: Number(p["minute"]), s: Number(p["second"]) };
}

const time12 = (date: Date, timeZone: string) =>
  date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone }).replace("AM", "am").replace("PM", "pm");

/** "13:04" (Malaysia) → "1:04 pm". */
const hm12 = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

function WatchPage() {
  const { t, lang } = useLang();
  const now = useNow();
  const [zone, setZone] = useZone();
  const { week, error } = usePrayerWeek(zone);

  const today = now && week ? week.days.find((d) => d.date === malaysiaDate(now)) ?? null : null;
  const next = useMemo(() => (week && now ? nextPrayer(week, now) : null), [week, now]);

  if (!now) return <PrayerAppShell active="watch" zone={zone} onZone={setZone}><div className="min-h-[70vh]" /></PrayerAppShell>;

  const my = partsIn(now, "Asia/Kuala_Lumpur");
  const pad = (n: number) => String(n).padStart(2, "0");
  const gregorian = now.toLocaleDateString(lang === "ms" ? "ms-MY" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
  const left = next ? Math.max(0, Math.floor((next.at.getTime() - now.getTime()) / 1000)) : 0;
  const hijriDay = today?.hijri ? Number(today.hijri.slice(8, 10)) : null;

  return (
    <PrayerAppShell active="watch" zone={zone} onZone={setZone}>
      <section className="flex flex-col items-center pt-6 text-center">
        <MaqamyWatch now={now} hijriDay={hijriDay} skyTimes={today} label={t(`Time in Malaysia ${pad(my.h)}:${pad(my.m)}`, `Waktu Malaysia ${pad(my.h)}:${pad(my.m)}`)} />

        <div className="mt-5 grid w-full max-w-md grid-cols-2 divide-x divide-brand-gold/25 border-y border-brand-gold/25">
          {HOLY_CITIES.map((city) => (
            <div key={city.key} className="px-2 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-brand-gold">{t(city.en, city.ms)}</p>
              <p className="mt-1 font-display text-lg text-brand-cream">{time12(now, "Asia/Riyadh")}</p>
            </div>
          ))}
        </div>

        <p className="mt-6 font-display text-6xl tabular-nums tracking-wide text-brand-cream sm:text-7xl">{pad(my.h)}:{pad(my.m)}:{pad(my.s)}</p>
        {today?.hijri ? <p className="mt-2 font-display text-lg text-brand-gold">{formatHijri(today.hijri, lang)}</p> : null}
        <p className="text-sm text-brand-cream/70">{gregorian}</p>

        {next ? (
          <div className="mt-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-brand-gold">{t("Next", "Seterusnya")} · {PRAYER_LABELS[next.key].ms} {t("at", "pada")} {time12(next.at, "Asia/Kuala_Lumpur")}</p>
            <p className="mt-1 font-display text-3xl tabular-nums text-brand-cream">{Math.floor(left / 3600)}h {pad(Math.floor((left % 3600) / 60))}m {pad(left % 60)}s</p>
          </div>
        ) : null}

        <ul className="mt-6 grid w-full max-w-md grid-cols-3 gap-2">
          {GRID.map((key) => {
            const isNext = !!(next && today && next.key === key && next.at.getTime() === momentOf(today.date, today[key]).getTime());
            return (
              <li key={key} className={`border px-2 py-3 ${isNext ? "border-brand-gold bg-brand-gold/15" : "border-brand-gold/30"}`}>
                <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-brand-gold">{PRAYER_LABELS[key].ms}</p>
                <p className="mt-1 font-display text-xl text-brand-cream">{today ? hm12(today[key]) : "—"}</p>
              </li>
            );
          })}
        </ul>
        {error ? <p className="mt-4 text-sm text-brand-gold-soft">{t("Prayer times couldn't be loaded right now. Please try again shortly.", "Waktu solat tidak dapat dimuatkan sekarang. Sila cuba sebentar lagi.")}</p> : null}
      </section>
    </PrayerAppShell>
  );
}
