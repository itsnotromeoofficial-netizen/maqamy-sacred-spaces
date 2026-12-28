import { supabase } from "@/integrations/supabase/client";
import { affiliateFeeEndpoint, affiliateFeeRequestSchema, checkoutEndpoint, checkoutRequestSchema, type AffiliateFeeRequest, type CheckoutRequest } from "./checkout-policy";

export async function requestCheckout(input: CheckoutRequest): Promise<string> {
  return postCheckout(checkoutEndpoint(window.location.origin), checkoutRequestSchema.parse(input));
}

/** Starts the RM100 affiliate joining-fee payment for the signed-in affiliate. */
export async function requestAffiliateFee(input: AffiliateFeeRequest): Promise<string> {
  return postCheckout(affiliateFeeEndpoint(window.location.origin), affiliateFeeRequestSchema.parse(input));
}

async function postCheckout(endpoint: string, data: unknown): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 45_000);
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error("Your session has ended. Please sign in again before paying.");
    const response = await fetch(endpoint, {
      method: "POST", credentials: "omit", signal: controller.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(data),
    });
    const body = await response.json().catch(() => null) as { clientSecret?: string; error?: string } | null;
    if (body?.error) throw new Error(body.error);
    if (response.status === 401) throw new Error("Payment authorization was rejected. Please sign out and sign in again before retrying.");
    if (response.status === 403) throw new Error("Payment is not allowed from this website. Please open maqamy.co and retry.");
    if (response.status === 404) throw new Error("The payment service is not available at this address. Please contact MAQAMY before retrying.");
    if (response.status >= 500) throw new Error("The payment service is temporarily unavailable. Please retry payment shortly.");
    if (!response.ok || !body?.clientSecret) throw new Error("Payment could not start. Please try again; if this continues, contact MAQAMY.");
    return body.clientSecret;
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Payment took too long to respond. Please retry payment.");
    if (error instanceof TypeError) throw new Error("Could not reach the payment service. Check your connection and try again.");
    throw error;
  } finally { window.clearTimeout(timer); }
}