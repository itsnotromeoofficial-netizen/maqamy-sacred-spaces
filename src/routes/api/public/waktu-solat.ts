import { createFileRoute } from "@tanstack/react-router";

import { fetchOfficialWeek, isZoneCode } from "@/lib/waktu-solat";

/** Seven days of official prayer times for one zone, cached for an hour. */
export const Route = createFileRoute("/api/public/waktu-solat")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const zone = new URL(request.url).searchParams.get("zone") ?? "";
        if (!isZoneCode(zone)) return Response.json({ error: "Unknown zone." }, { status: 400 });
        try {
          const week = await fetchOfficialWeek(zone);
          return Response.json(week, { headers: { "cache-control": "public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400" } });
        } catch {
          return Response.json({ error: "Prayer times are temporarily unavailable." }, { status: 502, headers: { "cache-control": "no-store" } });
        }
      },
    },
  },
});
