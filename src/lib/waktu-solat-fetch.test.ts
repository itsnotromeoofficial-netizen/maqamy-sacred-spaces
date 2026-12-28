import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fetchOfficialWeek } from "./waktu-solat";

const row = (date: string) => ({ hijri: "1448-07-18", date, day: "Monday", imsak: "05:54:00", fajr: "06:04:00", syuruk: "07:16:00", dhuha: "07:41:00", dhuhr: "13:21:00", asr: "16:44:00", maghrib: "19:22:00", isha: "20:36:00" });
const now = new Date("2026-12-28T04:00:00Z");

describe("official timetable fallback", () => {
  it("uses the month view when the week view fails, trimmed to today onwards", async () => {
    const asked: string[] = [];
    const fake = (async (url: string) => {
      asked.push(new URL(url).searchParams.get("period")!);
      if (url.includes("period=week")) return new Response("error", { status: 500 });
      return Response.json({ prayerTime: ["27-Dis-2026", "28-Dis-2026", "29-Dis-2026", "31-Dis-2026"].map(row) });
    }) as typeof fetch;
    const week = await fetchOfficialWeek("WLY01", now, fake);
    assert.deepEqual(asked, ["week", "month"]);
    assert.deepEqual(week.days.map((d) => d.date), ["2026-12-28", "2026-12-29", "2026-12-31"]);
  });
  it("fails only when no view has today", async () => {
    const fake = (async () => new Response("error", { status: 500 })) as typeof fetch;
    await assert.rejects(fetchOfficialWeek("WLY01", now, fake));
  });
});
