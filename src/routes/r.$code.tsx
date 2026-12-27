import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { normaliseCode, rememberRef, shouldCountTap, validCode } from "@/lib/affiliate";
import { tr } from "@/lib/i18n";

/** maqamy.co/r/CODE — remember the affiliate for 30 days, count the tap, then show the collections. */
export const Route = createFileRoute("/r/$code")({
  head: () => ({ meta: [
    { title: "MAQAMY — Sacred spaces for the home" },
    { name: "robots", content: "noindex" },
  ] }),
  component: ReferralLanding,
});

function ReferralLanding() {
  const { code: raw } = Route.useParams();
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    void (async () => {
      const code = normaliseCode(raw);
      if (validCode(code)) {
        const { data } = await supabase.rpc("affiliate_public", { _code: code });
        const row = Array.isArray(data) ? data[0] : null;
        if (row) {
          rememberRef(row.code);
          if (shouldCountTap(row.code)) void supabase.rpc("affiliate_track_click", { _code: row.code });
          const percent = Number(row.customer_discount);
          if (percent > 0) toast.success(tr(`${row.code} applied · ${percent}% off your order at the cart.`, `${row.code} digunakan · diskaun ${percent}% di troli.`));
        }
      }
      if (alive) await navigate({ to: "/collections", replace: true });
    })();
    return () => { alive = false; };
  }, [raw, navigate]);

  return <main className="flex min-h-screen items-center justify-center bg-brand-forest">
    <div className="h-12 w-1 animate-spin-bar bg-brand-gold" aria-label="Loading" />
  </main>;
}
