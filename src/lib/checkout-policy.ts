import { z } from "zod";
import { safeReturnUrl } from "./security-policy";

export const checkoutRequestSchema = z.object({
  // New orders are YYYYMMDD plus a daily sequence of 3+ digits; older orders are MQ-XXXXXXXX.
  orderNumber: z.string().regex(/^(?:MQ-[A-Z0-9]{6,12}|20\d{6}\d{3,6})$/),
  returnUrl: z.string().max(2000).refine((v) => safeReturnUrl(v), "Invalid payment return address"),
  environment: z.enum(["sandbox", "live"]),
}).strict();
export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;

export function checkoutEndpoint(origin: string) {
  const url = new URL(origin);
  // Preview hosts have a separate editor authorization gate that rejects shopper
  // bearer tokens before our handler. Use the public hosted service everywhere
  // except localhost, where the handler can be tested directly.
  const local = url.hostname === "localhost";
  return `${local ? url.origin : "https://maqamy-sacred-spaces.lovable.app"}/api/public/payments/checkout`;
}

export function allowedCheckoutOrigin(origin: string) {
  return safeReturnUrl(`${origin}/cart`);
}
/** The affiliate joining fee: only the return page and environment come from the browser. */
export const affiliateFeeRequestSchema = z.object({
  returnUrl: z.string().max(2000).refine((v) => safeReturnUrl(v, "/affiliate"), "Invalid payment return address"),
  environment: z.enum(["sandbox", "live"]),
}).strict();
export type AffiliateFeeRequest = z.infer<typeof affiliateFeeRequestSchema>;

export function affiliateFeeEndpoint(origin: string) {
  return checkoutEndpoint(origin).replace(/\/checkout$/, "/affiliate-fee");
}
