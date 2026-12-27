import { createHash, createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { ORDER_STATUSES } from "./orders";
import { typographySchema } from "./typography";
import { adminClaimsSchema, canAdminPerform, safeMediaUrl, validMediaBytes, type AdminClaims } from "./security-policy";

/**
 * Admin back office. Runs only on the Lovable-hosted server (it needs the
 * service key), and is reached over a token-authenticated HTTP endpoint so the
 * admin page works from any host (maqamy.co on Vercel included).
 */

export class AdminError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

type Claims = AdminClaims;
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

function secret() {
  const s = process.env["MAQAMY_ADMIN_SESSION_SECRET"];
  if (!s) throw new AdminError("Admin is not configured.", 500);
  return s;
}
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const sign = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");

export function issueToken(c: Omit<Claims, "exp">) {
  const body = b64(JSON.stringify({ ...c, exp: Date.now() + TOKEN_TTL_MS }));
  return `${body}.${sign(body)}`;
}

export function verifyToken(token: string | null): Claims | null {
  if (!token || token.length > 2048) return null;
  if (token.split(".").length !== 2) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const a = Buffer.from(sig); const b = Buffer.from(sign(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = adminClaimsSchema.safeParse(JSON.parse(Buffer.from(body, "base64url").toString("utf8")));
    return parsed.success && parsed.data.exp > Date.now() ? parsed.data : null;
  } catch { return null; }
}

function matches(input: string, expected: string) {
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}
function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${pbkdf2Sync(password, salt, 100_000, 32, "sha256").toString("hex")}`;
}
function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = pbkdf2Sync(password, salt, 100_000, 32, "sha256");
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function currentAdminClaims(claims: Claims): Promise<Claims | null> {
  if (claims.master) {
    return claims.u === process.env["MAQAMY_ADMIN_USERNAME"] && claims.team === "Owner" ? claims : null;
  }
  // Identity UUIDs prevent a removed account's token being reused after its username is recreated.
  if (!claims.accountId) return null;
  const { data, error } = await (await db()).from("admin_accounts").select("id, username, team").eq("id", claims.accountId).eq("username", claims.u).maybeSingle();
  if (error) throw new AdminError("Account access could not be checked. Please try again.", 503);
  return data ? { ...claims, u: data.username, team: data.team, master: false } : null;
}

export async function runAdminAction(action: string, input: unknown, claims: Claims) {
  if (!Object.hasOwn(actions, action) && !Object.hasOwn(affiliateActions, action) && !Object.hasOwn(voucherActions, action) && !Object.hasOwn(enquiryActions, action)) throw new AdminError("Unknown action.");
  if (!canAdminPerform(action, claims)) throw new AdminError("Your team does not have permission for this action.", 403);
  const handler = Object.hasOwn(actions, action) ? actions[action] : Object.hasOwn(affiliateActions, action) ? affiliateActions[action] : Object.hasOwn(voucherActions, action) ? voucherActions[action] : enquiryActions[action];
  if (!handler) throw new AdminError("Unknown action.");
  return handler(input, claims);
}

/* ---------- Rate limiting ---------- */

export async function rateLimit(bucket: string, key: string, windowSeconds: number, max: number) {
  const { data, error } = await (await db()).rpc("rate_limit_hit", { _bucket: bucket, _key: key, _window_seconds: windowSeconds, _max: max });
  if (error) return; // never lock admins out because the limiter itself failed
  if (data === false) throw new AdminError("Too many attempts. Please wait a few minutes and try again.", 429);
}

/* ---------- Login (brute-force protected) ---------- */

const FAIL_WINDOW = 15 * 60;
const MAX_FAILS_PER_IP = 5;
const MAX_FAILS_PER_USER = 10;

export async function login(input: unknown, ip: string) {
  const data = z.object({ username: z.string().trim().min(1).max(100), password: z.string().min(1).max(200), website: z.string().max(200).optional() }).strict().parse(input);
  if (data.website) throw new AdminError("Those details were not recognised.", 401);
  const client = await db();
  const user = data.username.toLowerCase();
  const [ipFails, userFails] = await Promise.all([
    client.rpc("rate_limit_count", { _bucket: "admin-fail-ip", _key: ip, _window_seconds: FAIL_WINDOW }),
    client.rpc("rate_limit_count", { _bucket: "admin-fail-user", _key: user, _window_seconds: FAIL_WINDOW }),
  ]);
  if ((ipFails.data ?? 0) >= MAX_FAILS_PER_IP || (userFails.data ?? 0) >= MAX_FAILS_PER_USER) {
    throw new AdminError("Too many failed attempts. Sign-in is locked for 15 minutes.", 429);
  }

  let claims: Omit<Claims, "exp"> | null = null;
  const ownerUser = process.env["MAQAMY_ADMIN_USERNAME"];
  const ownerPass = process.env["MAQAMY_ADMIN_PASSWORD"];
  if (ownerUser && ownerPass && matches(data.username, ownerUser) && matches(data.password, ownerPass)) {
    claims = { u: ownerUser, team: "Owner", master: true };
  } else {
    const { data: account } = await client.from("admin_accounts").select("id, username, team, password_hash").eq("username", data.username).maybeSingle();
    if (account && verifyPassword(data.password, account.password_hash)) claims = { u: account.username, team: account.team, master: false, accountId: account.id };
  }

  if (!claims) {
    await Promise.all([
      client.rpc("rate_limit_hit", { _bucket: "admin-fail-ip", _key: ip, _window_seconds: FAIL_WINDOW, _max: 1000 }),
      client.rpc("rate_limit_hit", { _bucket: "admin-fail-user", _key: user, _window_seconds: FAIL_WINDOW, _max: 1000 }),
    ]);
    const left = MAX_FAILS_PER_IP - (ipFails.data ?? 0) - 1;
    throw new AdminError(left > 0 ? `Those details were not recognised. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many failed attempts. Sign-in is locked for 15 minutes.", left > 0 ? 401 : 429);
  }
  await client.rpc("rate_limit_clear", { _bucket: "admin-fail-ip", _key: ip });
  return { token: issueToken(claims), session: { authenticated: true, username: claims.u, team: claims.team, master: claims.master } };
}

/* ---------- Actions ---------- */

const list = z.array(z.string().trim().min(1).max(180)).max(30);
const productSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(100),
  collection: z.string().trim().min(2).max(60),
  package: z.string().trim().min(1).max(60),
  description: z.string().trim().max(1000),
  specifications: list, features: list, colours: list, varieties: list,
  price: z.number().int().min(0).max(10_000_000),
  stock: z.number().int().min(0).max(1_000_000),
  image_url: safeMediaUrl.nullable().or(z.literal("")),
  display_order: z.number().int().min(0).max(100_000),
  availability: z.enum(["available", "preorder", "out_of_stock"]).default("available"),
});
const idOnly = z.object({ id: z.string().uuid() });

type Handler = (input: unknown, c: Claims) => Promise<unknown>;

const master = (c: Claims) => { if (!c.master) throw new AdminError("Only the owner account can manage admins.", 403); };

async function voidCommission(client: Awaited<ReturnType<typeof db>>, orderId: string, reason: string) {
  const { error } = await client.from("affiliate_commissions").update({ status: "void", void_reason: reason }).eq("order_id", orderId).in("status", ["pending", "approved"]);
  if (error && !missingSchema(error)) throw new AdminError("The affiliate commission for this order could not be cancelled.");
}

/** True when a table or column from a not-yet-applied migration is missing. */
function missingSchema(error: { code?: string; message?: string }) {
  return ["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code ?? "") || /does not exist|schema cache/i.test(error.message ?? "");
}

const affiliateUpdate = z.object({
  id: z.string().uuid(),
  status: z.enum(["applied", "active", "paused", "rejected"]).optional(),
  commission_rate: z.number().min(0).max(50).optional(),
  customer_discount: z.number().min(0).max(50).optional(),
  admin_note: z.string().max(500).optional(),
});
const monthInput = z.object({ month: z.string().regex(/^\d{4}-\d{2}-01$/) });

export const affiliateActions: Record<string, Handler> = {
  listAffiliates: async (_i, c) => {
    master(c);
    const client = await db();
    await client.rpc("affiliate_release_due");
    const [{ data: affs, error }, { data: comms, error: cErr }] = await Promise.all([
      client.from("affiliates").select("*").order("created_at", { ascending: false }).limit(1000),
      client.from("affiliate_commissions").select("affiliate_id, status, amount").limit(20000),
    ]);
    if (error || cErr) throw new AdminError("Affiliates could not be loaded");
    const sums = new Map<string, { pending: number; approved: number; paid: number; orders: number }>();
    for (const row of comms ?? []) {
      const s = sums.get(row.affiliate_id) ?? { pending: 0, approved: 0, paid: 0, orders: 0 };
      if (row.status !== "void") s.orders += 1;
      if (row.status === "pending" || row.status === "approved" || row.status === "paid") s[row.status] += row.amount;
      sums.set(row.affiliate_id, s);
    }
    // Introduced customers and pending link-name requests (absent before migration 0013).
    const [refs, reqs] = await Promise.all([
      client.from("affiliate_referrals").select("affiliate_id").limit(50000),
      client.from("affiliate_code_requests").select("id, affiliate_id, old_code, new_code, created_at").eq("status", "pending").limit(1000),
    ]);
    const introduced = new Map<string, number>();
    for (const r of refs.data ?? []) introduced.set(r.affiliate_id, (introduced.get(r.affiliate_id) ?? 0) + 1);
    const requests = new Map((reqs.data ?? []).map((r) => [r.affiliate_id, r]));
    return (affs ?? []).map((a) => ({
      ...a,
      totals: sums.get(a.id) ?? { pending: 0, approved: 0, paid: 0, orders: 0 },
      introduced: introduced.get(a.id) ?? 0,
      code_request: requests.get(a.id) ?? null,
    }));
  },
  decideAffiliateCode: async (input, c) => {
    master(c);
    const d = z.object({ id: z.string().uuid(), approve: z.boolean() }).parse(input);
    const { data, error } = await (await db()).rpc("affiliate_decide_code", { _request: d.id, _approve: d.approve, _by: c.u });
    if (error) throw new AdminError(error.message || "The request could not be updated.");
    return data;
  },
  updateAffiliate: async (input, c) => {
    master(c);
    const { id, ...values } = affiliateUpdate.parse(input);
    const client = await db();
    const { data: current } = await client.from("affiliates").select("status").eq("id", id).maybeSingle();
    if (!current) throw new AdminError("Affiliate not found.", 404);
    const approving = values.status === "active" && current.status === "applied";
    const changes = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)) as { [K in keyof typeof values]?: NonNullable<(typeof values)[K]> };
    const { data, error } = await client.from("affiliates").update({
      ...changes, updated_at: new Date().toISOString(),
      ...(approving ? { approved_at: new Date().toISOString(), approved_by: c.u } : {}),
    }).eq("id", id).select().single();
    if (error) throw new AdminError("Affiliate could not be updated.");
    return data;
  },
  listAffiliateCommissions: async (input, c) => {
    master(c);
    const { id } = idOnly.parse(input);
    const client = await db();
    await client.rpc("affiliate_release_due");
    const [{ data: comms, error }, { data: payouts, error: pErr }] = await Promise.all([
      client.from("affiliate_commissions").select("*").eq("affiliate_id", id).order("created_at", { ascending: false }).limit(500),
      client.from("affiliate_payouts").select("*").eq("affiliate_id", id).order("paid_at", { ascending: false }).limit(200),
    ]);
    if (error || pErr) throw new AdminError("Commissions could not be loaded");
    return { commissions: comms ?? [], payouts: payouts ?? [] };
  },
  payAffiliate: async (input, c) => {
    master(c);
    const d = z.object({ id: z.string().uuid(), reference: z.string().trim().min(1, "Add the bank transfer reference.").max(120) }).parse(input);
    const { data, error } = await (await db()).rpc("affiliate_record_payout", { _affiliate: d.id, _reference: d.reference, _by: c.u });
    if (error) throw new AdminError(error.message.includes("Nothing approved") ? "Nothing approved to pay yet." : "Payout could not be recorded.");
    return data;
  },
  affiliateMonthlyReport: async (input, c) => {
    master(c);
    const { month } = monthInput.parse(input);
    const { monthRange } = await import("./affiliate");
    const { start, end } = monthRange(month);
    const client = await db();
    await client.rpc("affiliate_release_due");
    const [affs, comms, clicks, payouts, orders] = await Promise.all([
      client.from("affiliates").select("id, full_name, code, commission_rate, status").limit(1000),
      client.from("affiliate_commissions").select("affiliate_id, base_amount, amount, status").gte("created_at", start).lt("created_at", end).limit(20000),
      client.from("affiliate_clicks").select("affiliate_id").gte("created_at", start).lt("created_at", end).limit(100000),
      client.from("affiliate_payouts").select("affiliate_id, amount").gte("paid_at", start).lt("paid_at", end).limit(5000),
      client.from("orders").select("total, discount_amount, affiliate_id").eq("payment_status", "paid").gte("created_at", start).lt("created_at", end).limit(20000),
    ]);
    if (affs.error || comms.error || clicks.error || payouts.error || orders.error) throw new AdminError("The monthly report could not be loaded");
    const rows = new Map((affs.data ?? []).map((a) => [a.id, { ...a, taps: 0, orders: 0, sales: 0, commission: 0, voided: 0, paid_out: 0 }]));
    for (const k of clicks.data ?? []) { const r = rows.get(k.affiliate_id); if (r) r.taps += 1; }
    for (const m of comms.data ?? []) {
      const r = rows.get(m.affiliate_id); if (!r) continue;
      if (m.status === "void") { r.voided += 1; continue; }
      r.orders += 1; r.sales += m.base_amount; r.commission += m.amount;
    }
    for (const p of payouts.data ?? []) { const r = rows.get(p.affiliate_id); if (r) r.paid_out += p.amount; }
    const paid = orders.data ?? [];
    const storeSales = paid.reduce((n, o) => n + o.total - (o.discount_amount ?? 0), 0);
    const affiliateSales = paid.filter((o) => o.affiliate_id).reduce((n, o) => n + o.total - (o.discount_amount ?? 0), 0);
    const discounts = paid.reduce((n, o) => n + (o.discount_amount ?? 0), 0);
    const list = [...rows.values()].filter((r) => r.taps || r.orders || r.voided || r.paid_out).sort((a, b) => b.sales - a.sales);
    return {
      month, rows: list,
      totals: {
        store_orders: paid.length, store_sales: storeSales, affiliate_orders: paid.filter((o) => o.affiliate_id).length,
        affiliate_sales: affiliateSales, discounts,
        commission: list.reduce((n, r) => n + r.commission, 0), paid_out: list.reduce((n, r) => n + r.paid_out, 0),
        taps: list.reduce((n, r) => n + r.taps, 0),
      },
    };
  },
};

const voucherInput = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,16}$/, "Use 3 to 16 letters or numbers for the code."),
  offer_type: z.enum(["percent", "amount"]),
  offer_value: z.number().int().positive().max(100_000),
  applies_to: z.string().trim().min(1).max(60).default("all"),
  starts_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  ends_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  max_uses: z.number().int().positive().max(1_000_000).nullable().default(null),
  restricted: z.boolean().default(false),
  active: z.boolean().default(true),
}).refine((v) => v.offer_type !== "percent" || v.offer_value <= 90, "A percentage voucher can be at most 90%.")
  .refine((v) => !v.starts_on || !v.ends_on || v.ends_on >= v.starts_on, "The end date must be after the start date.");
const voucherEmail = z.object({ voucher_id: z.string().uuid(), email: z.string().trim().toLowerCase().email("Type a full email address.").max(254) });

export const voucherActions: Record<string, Handler> = {
  listVouchers: async () => {
    const client = await db();
    const [vouchers, emails, used, profiles] = await Promise.all([
      client.from("vouchers").select("*").order("created_at", { ascending: false }).limit(500),
      client.from("voucher_emails").select("voucher_id, email, created_at").order("created_at").limit(20000),
      client.from("orders").select("voucher_id").eq("payment_status", "paid").not("voucher_id", "is", null).limit(50000),
      client.from("profiles").select("email").limit(50000),
    ]);
    if (vouchers.error || emails.error || used.error || profiles.error) throw new AdminError("Vouchers could not be loaded");
    const registered = new Set((profiles.data ?? []).map((p) => p.email.toLowerCase()));
    const uses = new Map<string, number>();
    for (const o of used.data ?? []) if (o.voucher_id) uses.set(o.voucher_id, (uses.get(o.voucher_id) ?? 0) + 1);
    return (vouchers.data ?? []).map((v) => ({
      ...v,
      used: uses.get(v.id) ?? 0,
      emails: (emails.data ?? []).filter((e) => e.voucher_id === v.id).map((e) => ({ email: e.email, registered: registered.has(e.email) })),
    }));
  },
  saveVoucher: async (input, c) => {
    const { id, ...values } = voucherInput.parse(input);
    const client = await db();
    {
      const { data: clash } = await client.from("affiliates").select("id").eq("code", values.code).maybeSingle();
      if (clash) throw new AdminError("An affiliate already uses that code. Choose another.", 409);
    }
    const r = id
      ? await client.from("vouchers").update({ ...values, updated_at: new Date().toISOString() }).eq("id", id).select().single()
      : await client.from("vouchers").insert({ ...values, created_by: c.u }).select().single();
    if (r.error) throw new AdminError(r.error.code === "23505" ? "Another voucher already uses that code." : "Voucher could not be saved.");
    return r.data;
  },
  deleteVoucher: async (input) => {
    const { id } = idOnly.parse(input);
    const client = await db();
    const { count } = await client.from("orders").select("id", { count: "exact", head: true }).eq("voucher_id", id);
    // Vouchers already on orders are switched off instead, so order history keeps the code.
    const r = count ? await client.from("vouchers").update({ active: false, updated_at: new Date().toISOString() }).eq("id", id) : await client.from("vouchers").delete().eq("id", id);
    if (r.error) throw new AdminError("Voucher could not be removed.");
    return { ok: true, archived: Boolean(count) };
  },
  addVoucherEmail: async (input, c) => {
    const d = voucherEmail.parse(input);
    const client = await db();
    const { error } = await client.from("voucher_emails").insert({ voucher_id: d.voucher_id, email: d.email, added_by: c.u });
    if (error) throw new AdminError(error.code === "23505" ? "That email is already on the list." : "Email could not be added.");
    const { data: profile } = await client.from("profiles").select("id").ilike("email", d.email).maybeSingle();
    return { email: d.email, registered: Boolean(profile) };
  },
  removeVoucherEmail: async (input) => {
    const d = voucherEmail.parse(input);
    const { error } = await (await db()).from("voucher_emails").delete().eq("voucher_id", d.voucher_id).eq("email", d.email);
    if (error) throw new AdminError("Email could not be removed.");
    return { ok: true };
  },
};

const enquiryUpdate = z.object({ id: z.string().uuid(), status: z.enum(["new", "replied", "closed"]) });

export const enquiryActions: Record<string, Handler> = {
  listEnquiries: async () => {
    const { data, error } = await (await db()).from("enquiries").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw new AdminError("Enquiries could not be loaded");
    return data ?? [];
  },
  updateEnquiry: async (input, c) => {
    const d = enquiryUpdate.parse(input);
    const { data, error } = await (await db()).from("enquiries").update({ status: d.status, handled_by: c.u, updated_at: new Date().toISOString() }).eq("id", d.id).select().single();
    if (error) throw new AdminError("Enquiry could not be updated.");
    return data;
  },
};

export const actions: Record<string, Handler> = {
  getTypography: async (_input, c) => {
    master(c);
    const { data, error } = await (await db()).from("typography_settings").select("settings").eq("id", "website").maybeSingle();
    if (error) throw new AdminError("Text sizes could not be loaded.");
    return typographySchema.parse(data?.settings ?? {});
  },
  saveTypography: async (input, c) => {
    master(c);
    const settings = typographySchema.parse(input);
    const { error } = await (await db()).from("typography_settings").upsert({ id: "website", settings, updated_at: new Date().toISOString() });
    if (error) throw new AdminError("Text sizes could not be saved.");
    return settings;
  },
  session: async (_i, c) => ({ authenticated: true, username: c.u, team: c.team, master: c.master }),

  listProducts: async () => {
    const { data, error } = await (await db()).from("products").select("*").order("display_order");
    if (error) throw new AdminError("Products could not be loaded");
    return data;
  },
  saveProduct: async (input) => {
    const d = productSchema.parse(input);
    const client = await db();
    const { id, ...values } = { ...d, image_url: d.image_url || null };
    const r = id ? await client.from("products").update(values).eq("id", id).select().single() : await client.from("products").insert(values).select().single();
    if (r.error) throw new AdminError(r.error.code === "23505" ? "That collection and package already exist." : "Product could not be saved.");
    return r.data;
  },
  adjustStock: async (input) => {
    const d = z.object({ id: z.string().uuid(), change: z.number().int().min(-1000).max(1000) }).parse(input);
    const client = await db();
    const { data: p, error } = await client.from("products").select("stock").eq("id", d.id).single();
    if (error || !p) throw new AdminError("Product not found.", 404);
    const stock = Math.max(0, p.stock + d.change);
    const u = await client.from("products").update({ stock }).eq("id", d.id);
    if (u.error) throw new AdminError("Stock could not be updated.");
    return { stock };
  },
  setStock: async (input) => {
    const d = z.object({ id: z.string().uuid(), stock: z.number().int().min(0).max(1_000_000) }).parse(input);
    const { error } = await (await db()).from("products").update({ stock: d.stock }).eq("id", d.id);
    if (error) throw new AdminError("Stock could not be updated.");
    return { stock: d.stock };
  },
  deleteProduct: async (input) => {
    const { id } = idOnly.parse(input);
    const { error } = await (await db()).from("products").delete().eq("id", id);
    if (error) throw new AdminError("Product could not be deleted.");
    return { ok: true };
  },

  listOrders: async (_i, c) => {
    const client = await db();
    let q = client.from("orders").select("*").order("created_at", { ascending: false }).limit(500);
    if (!c.master && c.team === "Delivery Team") {
      const { data: me } = await client.from("admin_accounts").select("id").eq("username", c.u).maybeSingle();
      q = q.eq("assigned_to", me?.id ?? "00000000-0000-0000-0000-000000000000");
    }
    const { data, error } = await q;
    if (error) throw new AdminError("Orders could not be loaded");
    const ids = [...new Set((data ?? []).map((o) => o.assigned_to).filter(Boolean))] as string[];
    const names = new Map<string, string>();
    if (ids.length) {
      const { data: accs } = await client.from("admin_accounts").select("id, username").in("id", ids);
      for (const a of accs ?? []) names.set(a.id, a.username);
    }
    // Affiliate who introduced the order: owner and Sales Team only (Delivery does not need it).
    const affiliates = new Map<string, { name: string; code: string; email: string }>();
    const affIds = c.master || c.team === "Sales Team" ? ([...new Set((data ?? []).map((o) => o.affiliate_id).filter(Boolean))] as string[]) : [];
    if (affIds.length) {
      const { data: affs, error: affError } = await client.from("affiliates").select("id, full_name, code, email").in("id", affIds);
      if (affError && !missingSchema(affError)) throw new AdminError("Orders could not be loaded");
      for (const a of affs ?? []) affiliates.set(a.id, { name: a.full_name, code: a.code, email: a.email });
    }
    return (data ?? []).map((o) => ({
      ...o,
      assigned_username: o.assigned_to ? (names.get(o.assigned_to) ?? null) : null,
      affiliate: o.affiliate_id ? (affiliates.get(o.affiliate_id) ?? null) : null,
    }));
  },

  listDeliveryTeam: async () => {
    const { data, error } = await (await db()).from("admin_accounts").select("id, username").eq("team", "Delivery Team").order("username");
    if (error) throw new AdminError("Delivery team could not be loaded");
    return data ?? [];
  },

  approveOrder: async (input, c) => {
    if (!c.master) throw new AdminError("Only the owner can approve orders.", 403);
    const d = z.object({ id: z.string().uuid(), assign_to: z.string().uuid() }).parse(input);
    const client = await db();
    const { data: courier } = await client.from("admin_accounts").select("id, username, team").eq("id", d.assign_to).maybeSingle();
    if (!courier || courier.team !== "Delivery Team") throw new AdminError("Choose a member of the Delivery Team.", 400);
    const { data: order, error } = await client.from("orders").select("*").eq("id", d.id).single();
    if (error || !order) throw new AdminError("Order not found.", 404);
    if (order.status !== "pending") throw new AdminError("This order was already handled.", 409);
    const items = (order.items ?? []) as { collection: string; package: string; quantity: number }[];
    for (const item of items) {
      const { data: p } = await client.from("products").select("id, stock").eq("collection", item.collection).eq("package", item.package).maybeSingle();
      if (p) await client.from("products").update({ stock: Math.max(0, p.stock - item.quantity) }).eq("id", p.id);
    }
    const u = await client.from("orders").update({ status: "approved", assigned_to: courier.id, approved_by: c.u }).eq("id", d.id);
    if (u.error) throw new AdminError("Order could not be approved.");
    const inv = await client.from("invoices").insert({
      // Invoice number mirrors the order number so auditors can trace one reference.
      invoice_number: order.order_number, order_id: order.id, order_number: order.order_number, user_id: order.user_id,
      customer_name: order.customer_name, customer_email: order.customer_email,
      customer_phone: order.customer_phone, customer_address: order.customer_address,
      items: order.items, total: order.total - (order.discount_amount ?? 0),
    }).select("invoice_number").single();
    if (inv.error) throw new AdminError("Order approved, but the invoice could not be created.");
    return { ok: true, invoice_number: inv.data.invoice_number, assigned_to: courier.username };
  },

  updateOrderStatus: async (input, c) => {
    const d = z.object({ id: z.string().uuid(), status: z.enum(ORDER_STATUSES) }).parse(input);
    const client = await db();
    const { data: order, error } = await client.from("orders").select("status, items, assigned_to").eq("id", d.id).single();
    if (error || !order) throw new AdminError("Order not found.", 404);
    if (!c.master) {
      if (c.team !== "Delivery Team") throw new AdminError("Only the owner or the Delivery Team can update orders.", 403);
      const { data: me } = await client.from("admin_accounts").select("id").eq("username", c.u).maybeSingle();
      if (!me || order.assigned_to !== me.id) throw new AdminError("This order is assigned to someone else.", 403);
      if (!["preparing", "shipped", "delivered"].includes(d.status)) throw new AdminError("The Delivery Team can only move an order to preparing, shipped or delivered.", 403);
      if (order.status === "pending" || order.status === "rejected") throw new AdminError("This order is not approved yet.", 409);
    } else if (order.status === "pending" && d.status === "approved") {
      throw new AdminError("Use Approve and assign a Delivery Team member instead.", 400);
    }
    let u = await client.from("orders").update({ status: d.status, ...(d.status === "delivered" ? { delivered_at: new Date().toISOString() } : {}) }).eq("id", d.id);
    // Before the affiliate migration runs there is no delivered_at column; keep status updates working.
    if (u.error && d.status === "delivered" && missingSchema(u.error)) u = await client.from("orders").update({ status: d.status }).eq("id", d.id);
    if (u.error) throw new AdminError("Order could not be updated.");
    // A declined order earns no commission.
    if (d.status === "rejected") await voidCommission(client, d.id, "Order declined");
    return { ok: true };
  },

  deleteOrder: async (input, c) => {
    if (!c.master) throw new AdminError("Only the owner can delete orders.", 403);
    const { id } = idOnly.parse(input);
    const client = await db();
    const { data: order, error } = await client.from("orders").select("id, status").eq("id", id).maybeSingle();
    if (error || !order) throw new AdminError("Order not found.", 404);
    if (order.status === "pending") throw new AdminError("Approve or decline this order before deleting it.", 409);
    await voidCommission(client, id, "Order deleted");
    await client.from("invoices").delete().eq("order_id", id);
    const del = await client.from("orders").delete().eq("id", id);
    if (del.error) throw new AdminError("Order could not be deleted.");
    return { ok: true };
  },

  listInvoices: async (_i, c) => {
    if (!c.master) throw new AdminError("Only the owner can view invoices.", 403);
    const { data, error } = await (await db()).from("invoices").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw new AdminError("Invoices could not be loaded");
    return data ?? [];
  },
  searchInvoice: async (input, c) => {
    if (!c.master) throw new AdminError("Only the owner can view invoices.", 403);
    const d = z.object({ order_number: z.string().trim().min(3).max(40) }).parse(input);
    const { data, error } = await (await db()).from("invoices").select("*").ilike("order_number", `%${d.order_number}%`).order("created_at", { ascending: false }).limit(20);
    if (error) throw new AdminError("Invoice search failed.");
    return data ?? [];
  },

  listCustomers: async () => {
    const client = await db();
    const [{ data: profiles, error }, users, { data: orders }] = await Promise.all([
      client.from("profiles").select("*").order("created_at", { ascending: false }),
      client.auth.admin.listUsers({ perPage: 1000 }),
      client.from("orders").select("user_id"),
    ]);
    if (error) throw new AdminError("Customers could not be loaded");
    const bans = new Map((users.data?.users ?? []).map((u) => [u.id, (u as { banned_until?: string | null }).banned_until ?? null]));
    const counts = new Map<string, number>();
    for (const o of orders ?? []) counts.set(o.user_id, (counts.get(o.user_id) ?? 0) + 1);
    const [refs, affs] = await Promise.all([
      client.from("affiliate_referrals").select("user_id, affiliate_id").limit(50000),
      client.from("affiliates").select("id, full_name, code").limit(5000),
    ]);
    const affName = new Map((affs.data ?? []).map((a) => [a.id, { name: a.full_name, code: a.code }]));
    const introducerOf = new Map((refs.data ?? []).map((r) => [r.user_id, affName.get(r.affiliate_id) ?? null]));
    return (profiles ?? []).map((p) => {
      const until = bans.get(p.id) ?? null;
      const active = until && new Date(until).getTime() > Date.now() ? until : null;
      return { ...p, banned_until: active, orders: counts.get(p.id) ?? 0, introducer: introducerOf.get(p.id) ?? null };
    });
  },
  banCustomer: async (input) => {
    const d = z.object({ id: z.string().uuid(), duration: z.enum(["30d", "permanent", "none"]) }).parse(input);
    const ban_duration = d.duration === "30d" ? "720h" : d.duration === "permanent" ? "876000h" : "none";
    const { error } = await (await db()).auth.admin.updateUserById(d.id, { ban_duration });
    if (error) throw new AdminError("Ban could not be updated.");
    return { ok: true };
  },
  deleteCustomer: async (input) => {
    const { id } = idOnly.parse(input);
    const client = await db();
    await client.from("cart_items").delete().eq("user_id", id);
    await client.from("orders").delete().eq("user_id", id);
    await client.from("profiles").delete().eq("id", id);
    const { error } = await client.auth.admin.deleteUser(id);
    if (error && !/not.*found/i.test(error.message)) throw new AdminError("Customer could not be deleted.");
    return { ok: true };
  },

  listAdmins: async (_i, c) => {
    master(c);
    const { data, error } = await (await db()).from("admin_accounts").select("id, username, team, created_at").order("team").order("username");
    if (error) throw new AdminError("Admins could not be loaded");
    return data;
  },
  createAdmin: async (input, c) => {
    master(c);
    const d = z.object({
      username: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9._-]+$/, "Username can use letters, numbers, dots, dashes and underscores."),
      team: z.string().trim().min(2).max(60),
      password: z.string().min(8).max(200),
    }).parse(input);
    if (matches(d.username, process.env["MAQAMY_ADMIN_USERNAME"] ?? "")) throw new AdminError("That username is taken.");
    const { error } = await (await db()).from("admin_accounts").insert({ username: d.username, team: d.team, password_hash: hashPassword(d.password) });
    if (error) throw new AdminError(error.code === "23505" ? "That username is taken." : "Admin could not be created.");
    return { ok: true };
  },
  deleteAdmin: async (input, c) => {
    master(c);
    const { id } = idOnly.parse(input);
    const { error } = await (await db()).from("admin_accounts").delete().eq("id", id);
    if (error) throw new AdminError("Admin could not be removed.");
    return { ok: true };
  },

  setAvailability: async (input) => {
    const d = z.object({ id: z.string().uuid(), availability: z.enum(["available", "preorder", "out_of_stock"]) }).parse(input);
    const { error } = await (await db()).from("products").update({ availability: d.availability }).eq("id", d.id);
    if (error) throw new AdminError("Availability could not be updated.");
    return d;
  },

  /* ---------- Site images ---------- */
  listSiteAssets: async (_i, c) => {
    master(c);
    const { data, error } = await (await db()).from("site_assets").select("*");
    if (error) throw new AdminError("Site images could not be loaded.");
    return data ?? [];
  },
  saveSiteAsset: async (input, c) => {
    master(c);
    const d = z.object({ key: z.enum(["logo", "home", "story", "auth", "noor", "janna"]), url: safeMediaUrl }).parse(input);
    const { error } = await (await db()).from("site_assets").upsert({ key: d.key, url: d.url, updated_at: new Date().toISOString() });
    if (error) throw new AdminError("Image could not be saved.");
    return d;
  },
  resetSiteAsset: async (input, c) => {
    master(c);
    const d = z.object({ key: z.string().min(1).max(40) }).parse(input);
    const { error } = await (await db()).from("site_assets").delete().eq("key", d.key);
    if (error) throw new AdminError("Image could not be reset.");
    return { ok: true };
  },

  /* ---------- Banners (home + collections carousel) ---------- */

  listBanners: async () => {
    const { data, error } = await (await db()).from("banners").select("*").order("display_order");
    if (error) throw new AdminError("Banners could not be loaded");
    return data ?? [];
  },
  saveBanner: async (input, c) => {
    master(c);
    const d = z.object({
      id: z.string().uuid().optional(),
      kind: z.enum(["image", "video"]),
      url: safeMediaUrl,
      title: z.string().trim().max(120),
      display_order: z.number().int().min(0).max(100_000),
      active: z.boolean(),
    }).parse(input);
    const client = await db();
    const { id, ...values } = d;
    const r = id ? await client.from("banners").update(values).eq("id", id).select().single() : await client.from("banners").insert(values).select().single();
    if (r.error) throw new AdminError("Banner could not be saved.");
    return r.data;
  },
  deleteBanner: async (input, c) => {
    master(c);
    const { id } = idOnly.parse(input);
    const { error } = await (await db()).from("banners").delete().eq("id", id);
    if (error) throw new AdminError("Banner could not be deleted.");
    return { ok: true };
  },
  uploadBanner: async (input, c) => {
    master(c);
    const d = z.object({
      kind: z.enum(["image", "video"]),
      filename: z.string().trim().min(1).max(200),
      content_type: z.string().trim().min(3).max(100),
      base64: z.string().min(10).max(140_000_000),
    }).parse(input);
    if (d.kind === "image" && !d.content_type.startsWith("image/")) throw new AdminError("That file is not an image.");
    if (d.kind === "video" && !d.content_type.startsWith("video/")) throw new AdminError("That file is not a video.");
    const bytes = Buffer.from(d.base64, "base64");
    if (bytes.length > 100 * 1024 * 1024) throw new AdminError("File must be below 100 MB.", 413);
    if (!validMediaBytes(bytes, d.kind, d.content_type)) throw new AdminError("Upload a PNG, JPEG, GIF, WebP, MP4, MOV, WebM or Ogg media file.");
    const safe = d.filename.replace(/[^A-Za-z0-9._-]/g, "-").slice(-80);
    const path = `${Date.now()}-${safe}`;
    const client = await db();
    const up = await client.storage.from("banners").upload(path, bytes, { contentType: d.content_type, upsert: false });
    if (up.error) throw new AdminError("Upload failed. Try a smaller file.");
    const signed = await client.storage.from("banners").createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
    if (signed.error || !signed.data?.signedUrl) throw new AdminError("Upload failed. Try again.");
    return { url: signed.data.signedUrl };
  },
};
