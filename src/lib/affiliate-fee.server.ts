import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createStripeClient, getStripeErrorMessage } from "@/lib/stripe.server";
import { AFFILIATE_FEE_RM, MEMBERSHIP_YEARS, membershipActive } from "./affiliate";
import type { AffiliateFeeRequest } from "./checkout-policy";

export const AFFILIATE_FEE_KIND = "affiliate_fee";

/** Embedded Stripe checkout for the RM100 joining fee of the signed-in, approved affiliate. */
export async function checkoutForAffiliateFee(data: AffiliateFeeRequest, context: { supabase: SupabaseClient<Database>; userId: string; email?: string | undefined }): Promise<{ clientSecret: string } | { error: string }> {
  try {
    const { supabase, userId } = context;
    const { data: me, error } = await supabase.from("affiliates").select("id, status, membership_until, fee_session_id, fee_environment").eq("user_id", userId).maybeSingle();
    if (error || !me) throw new Error("Please apply to join first.");
    if (me.status !== "active") throw new Error("You can pay once MAQAMY has approved your application.");
    if (membershipActive(me.membership_until)) throw new Error("Your membership is already active.");
    const stripe = createStripeClient(data.environment);
    if (me.fee_session_id && me.fee_environment === data.environment) {
      const existing = await stripe.checkout.sessions.retrieve(me.fee_session_id);
      if (existing.status === "open" && existing.client_secret) return { clientSecret: existing.client_secret };
    }
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ui_mode: "embedded_page",
      return_url: data.returnUrl,
      ...(context.email ? { customer_email: context.email } : {}),
      line_items: [{ quantity: 1, price_data: { currency: "myr", unit_amount: AFFILIATE_FEE_RM * 100, product_data: { name: `MAQAMY Affiliate membership (${MEMBERSHIP_YEARS} years)` } } }],
      payment_intent_data: { description: "MAQAMY Affiliate joining fee" },
      metadata: { kind: AFFILIATE_FEE_KIND, userId, affiliate_id: me.id },
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const bound = await supabaseAdmin.rpc("affiliate_bind_fee", { _user: userId, _session: session.id, _env: data.environment });
    if (bound.error) throw new Error("Payment could not be attached to your membership.");
    return { clientSecret: session.client_secret ?? "" };
  } catch (error) {
    return { error: getStripeErrorMessage(error) };
  }
}

/** Webhook: confirm a paid fee session; checks amount, currency and the bound affiliate. */
export async function markAffiliateFeePaid(session: { id: string; currency?: string | null; amount_total?: number | null; metadata?: Record<string, string> | null }, env: "sandbox" | "live") {
  if (session.currency !== "myr" || session.amount_total !== AFFILIATE_FEE_RM * 100) throw new Error("Fee amount does not match.");
  const userId = session.metadata?.["userId"];
  if (!userId) throw new Error("Fee payment has no member.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("affiliate_fee_paid", { _session: session.id, _env: env, _user: userId });
  if (error) throw new Error("Fee payment could not be saved.");
}
