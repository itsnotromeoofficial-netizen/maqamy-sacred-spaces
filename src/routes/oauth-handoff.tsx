import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { OAUTH_HANDOFF_KEY, buildCallbackHash, isTrustedReturn, validState } from "@/lib/oauth-handoff";
import { tr } from "@/lib/i18n";

export const Route = createFileRoute("/oauth-handoff")({
  head: () => ({ meta: [{ title: "Signing in — MAQAMY" }, { name: "robots", content: "noindex" }] }),
  component: OAuthHandoff,
});

type Pending = { state: string; returnTo: string };

/** Remove this host's copy of the session without a server call, so the session stays valid for maqamy.co. */
function dropLocalSession() {
  try {
    for (const key of Object.keys(window.localStorage)) if (key.startsWith("sb-") && key.endsWith("-auth-token")) window.localStorage.removeItem(key);
  } catch { /* storage blocked */ }
}

/** Runs on the Lovable-hosted app: Google sign-in here, then hand the session to maqamy.co. */
function OAuthHandoff() {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void (async () => {
      const params = new URLSearchParams(window.location.search);
      const state = params.get("state");
      const returnTo = params.get("return");
      // 1. Arriving from maqamy.co: start Google sign-in on this host.
      if (state && returnTo) {
        if (!validState(state) || !isTrustedReturn(returnTo)) { setError(tr("This sign-in link is not valid.", "Pautan log masuk ini tidak sah.")); return; }
        dropLocalSession();
        sessionStorage.setItem(OAUTH_HANDOFF_KEY, JSON.stringify({ state, returnTo } satisfies Pending));
        const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/oauth-handoff` });
        if (result.error) setError(tr("Google sign-in could not start. Please go back and try again.", "Log masuk Google tidak dapat dimulakan. Sila kembali dan cuba lagi."));
        return;
      }
      // 2. Back from Google: pass the new session to maqamy.co.
      let pending: Pending | null = null;
      try { pending = JSON.parse(sessionStorage.getItem(OAUTH_HANDOFF_KEY) ?? "null") as Pending | null; } catch { pending = null; }
      sessionStorage.removeItem(OAUTH_HANDOFF_KEY);
      if (!pending || !validState(pending.state) || !isTrustedReturn(pending.returnTo)) { setError(tr("Sign-in expired. Please go back and try again.", "Log masuk tamat tempoh. Sila kembali dan cuba lagi.")); return; }
      let { data } = await supabase.auth.getSession();
      for (let i = 0; !data.session && i < 10; i++) { await new Promise((r) => setTimeout(r, 300)); ({ data } = await supabase.auth.getSession()); }
      if (!data.session) { window.location.replace(`${pending.returnTo}/oauth-callback`); return; }
      supabase.auth.stopAutoRefresh();
      const hash = buildCallbackHash({ access: data.session.access_token, refresh: data.session.refresh_token, state: pending.state });
      dropLocalSession();
      window.location.replace(`${pending.returnTo}/oauth-callback#${hash}`);
    })();
  }, []);
  return <main className="flex min-h-screen items-center justify-center bg-brand-cream px-5 text-center text-brand-forest">
    {error ? <p role="alert" className="max-w-md font-display text-2xl">{error}</p> : <div className="h-12 w-1 animate-spin-bar bg-brand-gold" aria-label={tr("Signing in", "Sedang log masuk")} />}
  </main>;
}
