/**
 * Google sign-in for hosts without Lovable's /~oauth broker (maqamy.co on Vercel).
 *
 * maqamy.co sends the shopper to the Lovable-hosted /oauth-handoff page, which runs the
 * normal Lovable Google sign-in there and then returns the session to maqamy.co's
 * /oauth-callback in the URL fragment (never sent to a server). Only the trusted origins
 * below can receive it, and a one-time state checked on maqamy.co blocks forged logins.
 */
export const OAUTH_HOST = "https://maqamy-sacred-spaces.lovable.app";
export const TRUSTED_RETURN_ORIGINS = ["https://maqamy.co", "https://www.maqamy.co"];
export const OAUTH_STATE_KEY = "maqamy-oauth-state";
export const OAUTH_HANDOFF_KEY = "maqamy-oauth-handoff";

/** Hosts that serve Lovable's own /~oauth broker and can sign in directly. */
export function hasOwnOAuthBroker(hostname: string): boolean {
  return hostname === "localhost" || hostname.endsWith(".lovable.app") || hostname.endsWith(".lovableproject.com");
}

export function isTrustedReturn(origin: string): boolean {
  return TRUSTED_RETURN_ORIGINS.includes(origin);
}

/** A 32-character random state. */
export function newState(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function validState(state: string | null | undefined): state is string {
  return typeof state === "string" && /^[0-9a-f]{32}$/.test(state);
}

/** Fragment names differ from Supabase's own, so its URL detection never picks them up unchecked. */
export function buildCallbackHash(t: { access: string; refresh: string; state: string }): string {
  return new URLSearchParams({ maqamy_at: t.access, maqamy_rt: t.refresh, maqamy_state: t.state }).toString();
}

export function parseCallbackHash(hash: string): { access: string; refresh: string; state: string } | null {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const access = p.get("maqamy_at"), refresh = p.get("maqamy_rt"), state = p.get("maqamy_state");
  if (!access || !refresh || !validState(state)) return null;
  return { access, refresh, state };
}

/** Only same-site paths may follow sign-in. */
export function safeNext(path: string | null | undefined): string {
  return typeof path === "string" && path.startsWith("/") && !path.startsWith("//") ? path : "/";
}
