import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { OAUTH_STATE_KEY, parseCallbackHash, safeNext } from "@/lib/oauth-handoff";
import { tr } from "@/lib/i18n";

export const Route = createFileRoute("/oauth-callback")({
  head: () => ({ meta: [{ title: "Signing in — MAQAMY" }, { name: "robots", content: "noindex" }] }),
  component: OAuthCallback,
});

/** Runs on maqamy.co: accept the session from the Lovable-hosted sign-in if its state matches. */
function OAuthCallback() {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void (async () => {
      const got = parseCallbackHash(window.location.hash);
      // Clear the tokens from the address bar and history straight away.
      window.history.replaceState(null, "", window.location.pathname);
      let saved: { state: string; next: string } | null = null;
      try { saved = JSON.parse(sessionStorage.getItem(OAUTH_STATE_KEY) ?? "null") as { state: string; next: string } | null; } catch { saved = null; }
      sessionStorage.removeItem(OAUTH_STATE_KEY);
      if (!got || !saved || got.state !== saved.state) { setError(tr("This sign-in could not be confirmed. Please try again.", "Log masuk ini tidak dapat disahkan. Sila cuba lagi.")); return; }
      const { error: sessionError } = await supabase.auth.setSession({ access_token: got.access, refresh_token: got.refresh });
      if (sessionError) { setError(tr("Google sign-in failed. Please try again.", "Log masuk Google gagal. Sila cuba lagi.")); return; }
      window.location.replace(safeNext(saved.next));
    })();
  }, []);
  return <main className="flex min-h-screen items-center justify-center bg-brand-cream px-5 text-center text-brand-forest">
    {error ? <div><p role="alert" className="max-w-md font-display text-2xl">{error}</p><a href="/auth" className="mt-6 inline-block text-sm underline underline-offset-4">{tr("Back to sign in", "Kembali ke log masuk")}</a></div> : <div className="h-12 w-1 animate-spin-bar bg-brand-gold" aria-label={tr("Signing in", "Sedang log masuk")} />}
  </main>;
}
