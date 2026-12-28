import { createFileRoute } from "@tanstack/react-router";
import { type StripeEnv, verifyWebhook } from "@/lib/stripe.server";

async function markOrderPaid(session: { id: string; currency?: string | null; amount_subtotal?: number | null; amount_total?: number | null; metadata?: Record<string, string> | null }, env: StripeEnv, status: "paid" | "failed") {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order, error: readError } = await supabaseAdmin.from("orders").select("*").eq("payment_session_id", session.id).eq("payment_environment", env).maybeSingle();
  if (readError) throw new Error("Payment binding could not be read.");
  if (!order || session.metadata?.['order_id'] !== order.id || session.metadata?.['userId'] !== order.user_id) throw new Error("Payment does not match an order.");
  if (status === "paid" && (session.currency !== "myr" || session.amount_subtotal !== (order.payment_amount ?? order.total * 100))) throw new Error("Payment amount does not match.");
  const discount = Math.max(0, order.discount_amount ?? 0);
  if (status === "paid" && typeof session.amount_total === "number" && session.amount_total !== (order.payment_amount ?? order.total * 100) - discount * 100) throw new Error("Payment total does not match the order discount.");
  const { error } = await supabaseAdmin
    .from("orders")
    .update({ payment_status: status })
    .eq("id", order.id).neq("payment_status", "paid");
  if (error) throw new Error("Payment status could not be saved.");
  if (status !== "paid") return;
  let affiliateId = order.affiliate_id;
  // No affiliate code on the order: credit the customer's introducer (12 months from registering).
  if (!affiliateId) {
    const credited = await supabaseAdmin.rpc("order_credit_introducer", { _order: order.id });
    if (!credited.error && credited.data) affiliateId = credited.data;
  }
  if (affiliateId) await recordCommission(supabaseAdmin, { ...order, affiliate_id: affiliateId });
}

/** One commission per paid referred order; repeated webhooks are ignored. */
async function recordCommission(
  db: Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"],
  order: { id: string; order_number: string; total: number; items: unknown; affiliate_id: string | null; discount_amount: number | null },
) {
  if (!order.affiliate_id) return;
  const { data: affiliate } = await db.from("affiliates").select("id, commission_rate").eq("id", order.affiliate_id).maybeSingle();
  if (!affiliate) return;
  const { commissionFor, itemSummary } = await import("@/lib/affiliate");
  const { base, amount } = commissionFor(order.total, order.discount_amount ?? 0, Number(affiliate.commission_rate));
  const { error } = await db.from("affiliate_commissions").upsert({
    affiliate_id: affiliate.id, order_id: order.id, order_number: order.order_number,
    item_summary: itemSummary(order.items), base_amount: base, rate: Number(affiliate.commission_rate), amount,
  }, { onConflict: "order_id", ignoreDuplicates: true });
  if (error) throw new Error("Affiliate commission could not be saved.");
}

async function handleWebhook(req: Request, env: StripeEnv) {
  const event = await verifyWebhook(req, env);

  // Affiliate joining fee: a separate kind of checkout, never an order.
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    if (session.metadata?.["kind"] === "affiliate_fee") {
      if (session.payment_status === "paid") {
        const { markAffiliateFeePaid } = await import("@/lib/affiliate-fee.server");
        await markAffiliateFeePaid(session, env);
      }
      return;
    }
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const orderNumber = session.metadata?.order_number as string | undefined;
      if (!orderNumber) break;
      // "unpaid" means a delayed payment method was submitted but not settled
      // yet; async_payment_succeeded confirms it later.
      if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
        await markOrderPaid(session, env, "paid");
      }
      break;
    }
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      const orderNumber = session.metadata?.order_number as string | undefined;
      if (orderNumber) await markOrderPaid(session, env, "paid");
      break;
    }
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const session = event.data.object;
      const orderNumber = session.metadata?.order_number as string | undefined;
      if (orderNumber) await markOrderPaid(session, env, "failed");
      break;
    }
    default:
      console.log("Unhandled payment event:", event.type);
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          console.error("Webhook received with invalid or missing env query parameter:", rawEnv);
          return Response.json({ received: true, ignored: "invalid env" });
        }
        const env: StripeEnv = rawEnv;
        try {
          await handleWebhook(request, env);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
