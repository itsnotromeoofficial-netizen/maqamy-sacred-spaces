/**
 * Affiliate helpers shared by the browser pages and the server.
 * Money is whole ringgit, matching orders.total.
 */

export const AFFILIATE_REF_KEY = "maqamy-affiliate-ref";
export const AFFILIATE_TAP_KEY = "maqamy-affiliate-tap";
/** Introducer for a new account: from a link or typed at sign-up. Kept separately so a voucher does not erase it. */
export const INTRODUCER_KEY = "maqamy-introducer";
export const INTRODUCER_MONTHS = 12;
export const CODE_LOCK_MONTHS = 3;
/** One-time joining fee, paid after approval, for this many years of membership. */
export const AFFILIATE_FEE_RM = 100;
export const MEMBERSHIP_YEARS = 3;

/** True while a paid (or grandfathered) membership is current. */
export function membershipActive(until: string | null | undefined, now = new Date()): boolean {
  return Boolean(until) && new Date(until as string).getTime() > now.getTime();
}
export const REF_DAYS = 30;
export const RELEASE_DAYS = 14;

export type AffiliateStatus = "applied" | "active" | "paused" | "rejected";
export type CommissionStatus = "pending" | "approved" | "paid" | "void";

export const STATUS_LABELS: Record<AffiliateStatus, string> = {
  applied: "Applied", active: "Active", paused: "Paused", rejected: "Rejected",
};
export const COMMISSION_LABELS: Record<CommissionStatus, string> = {
  pending: "Pending", approved: "Approved", paid: "Paid", void: "Cancelled",
};

/** Upper-case letters and digits only, 3–16 characters. */
export function normaliseCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
}
export function validCode(code: string): boolean {
  return /^[A-Z0-9]{3,16}$/.test(code);
}

/** Customer discount in ringgit, rounded down so we never over-discount. */
export function discountFor(total: number, percent: number): number {
  if (total <= 0 || percent <= 0) return 0;
  return Math.floor((total * percent) / 100);
}

/** Commission is a share of what the customer actually paid for the items. */
export function commissionFor(total: number, discount: number, rate: number): { base: number; amount: number } {
  const base = Math.max(0, total - Math.max(0, discount));
  return { base, amount: Math.round((base * rate) / 100) };
}

export type StoredRef = { code: string; at: number };

/** The remembered referral, or null when absent, malformed or older than 30 days. */
export function readRef(raw: string | null, now = Date.now()): StoredRef | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredRef>;
    if (typeof parsed.code !== "string" || typeof parsed.at !== "number") return null;
    const code = normaliseCode(parsed.code);
    if (!validCode(code) || now - parsed.at > REF_DAYS * 86_400_000 || parsed.at > now + 60_000) return null;
    return { code, at: parsed.at };
  } catch { return null; }
}

export function rememberRef(code: string, now = Date.now()) {
  try { window.localStorage.setItem(AFFILIATE_REF_KEY, JSON.stringify({ code: normaliseCode(code), at: now })); } catch { /* storage blocked */ }
  rememberIntroducer(code, now);
}
export function rememberIntroducer(code: string, now = Date.now()) {
  try { window.localStorage.setItem(INTRODUCER_KEY, JSON.stringify({ code: normaliseCode(code), at: now })); } catch { /* storage blocked */ }
}
export function currentIntroducer(): StoredRef | null {
  try { return readRef(window.localStorage.getItem(INTRODUCER_KEY)); } catch { return null; }
}
export function forgetIntroducer() {
  try { window.localStorage.removeItem(INTRODUCER_KEY); } catch { /* storage blocked */ }
}

/** The date a link name can be changed: 3 months after it was set (calendar months). */
export function codeUnlockDate(codeSetAt: string): Date {
  // Same as Postgres "+ interval '3 months'": the day is clamped to the target month's last day.
  const d = new Date(codeSetAt);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + CODE_LOCK_MONTHS;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), lastDay), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()));
}
export function currentRef(): StoredRef | null {
  try { return readRef(window.localStorage.getItem(AFFILIATE_REF_KEY)); } catch { return null; }
}
export function forgetRef() {
  try { window.localStorage.removeItem(AFFILIATE_REF_KEY); } catch { /* storage blocked */ }
}

/** True once per device per code per Malaysia day, so taps are not inflated by reloads. */
export function shouldCountTap(code: string, now = Date.now()): boolean {
  const day = malaysiaDate(now);
  const mark = `${normaliseCode(code)}:${day}`;
  try {
    if (window.localStorage.getItem(AFFILIATE_TAP_KEY) === mark) return false;
    window.localStorage.setItem(AFFILIATE_TAP_KEY, mark);
  } catch { /* count anyway */ }
  return true;
}

/** YYYY-MM-DD in Malaysia time. */
export function malaysiaDate(ms: number): string {
  return new Date(ms + 8 * 3_600_000).toISOString().slice(0, 10);
}
/** First day of the month, YYYY-MM-01, Malaysia time. */
export function monthStart(ms: number): string {
  return `${malaysiaDate(ms).slice(0, 7)}-01`;
}
/** The previous `count` months, newest first, as YYYY-MM-01. */
export function recentMonths(ms: number, count = 12): string[] {
  const [y, m] = monthStart(ms).split("-").map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    return d.toISOString().slice(0, 10);
  });
}
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-MY", { month: "long", year: "numeric", timeZone: "UTC" });
}
/** [start, end) of a month as ISO instants, Malaysia time. */
export function monthRange(month: string): { start: string; end: string } {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const start = new Date(Date.UTC(y, m - 1, 1) - 8 * 3_600_000);
  const end = new Date(Date.UTC(y, m, 1) - 8 * 3_600_000);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** "1 × Niizam Essential, 1 × Zahraa Signature" from an order's items snapshot. */
export function itemSummary(items: unknown): string {
  if (!Array.isArray(items)) return "";
  return items.map((raw) => {
    const item = raw as { quantity?: number; name?: string; collection?: string; package?: string };
    const name = item.name ?? [item.collection, item.package].filter(Boolean).join(" ");
    return `${item.quantity ?? 1} × ${name}`.trim();
  }).join(", ").slice(0, 300);
}

/** Safe CSV cell: quotes, and blocks spreadsheet formula injection. */
export function csvCell(value: string | number): string {
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
