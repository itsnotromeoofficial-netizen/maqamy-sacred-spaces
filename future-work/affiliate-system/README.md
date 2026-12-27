# Affiliate system and promotion vouchers

Built and tested on its own branch. `main` and maqamy.co are untouched until the owner says go.

## The journey

| Step | Who | Where |
|---|---|---|
| 1. Apply | Affiliate (signed in) | `maqamy.co/affiliate`: name, WhatsApp, social handle, plan, chosen code, terms |
| 2. Wait | Affiliate | Same page shows "Application received" |
| 3. Approve or reject | Owner | Admin › Affiliates › New applications |
| 4. Share | Affiliate | Dashboard: link `maqamy.co/r/CODE` + Copy, or the typed code |
| 5. Shopper taps link | Shopper | Remembered on the device for 30 days; one tap counted per device per day |
| 6. Shopper pays | Shopper | Cart shows the code and discount; Stripe charges the discounted total |
| 7. Commission | System | Created as **Pending** when Stripe confirms payment |
| 8. Release | System | **Approved** 14 days after the order is marked Delivered; declined/deleted orders **Cancelled** |
| 9. Pay | Owner | Admin › Affiliates › Mark RM x paid (with bank reference) → **Paid** |
| 10. Report | Both | Affiliate: Monthly report tab. Owner: Admin › Affiliates › Monthly report (+ CSV) |

Rules: last code wins (a typed code replaces a link), no self-referral, one affiliate per order,
pausing an affiliate stops their link at once. Defaults: 10% commission, 10% customer discount,
both editable per affiliate (0–50%).

## What changed

- `supabase/migrations/20261227090000_affiliate_system.sql`: tables `affiliates`, `affiliate_clicks`,
  `affiliate_commissions`, `affiliate_payouts`; order columns `affiliate_id`, `affiliate_code`,
  `discount_amount`, `delivered_at`; row-level security; functions for register, tap, attach-to-order,
  monthly report, release and payout.
- `src/routes/affiliate.tsx`: join page, waiting page, dashboard (Dashboard, My orders, Monthly report, Payouts, Bank details).
- `src/routes/r.$code.tsx`: referral link.
- `src/routes/cart.tsx`: affiliate code box and discounted total.
- `src/lib/checkout.server.ts`: one-time Stripe coupon for the order's exact discount.
- `src/routes/api/public/payments/webhook.ts`: checks the discounted total and records the commission.
- `src/lib/admin.server.ts`, `admin-api.ts`, `security-policy.ts`, `components/maqamy/admin-affiliates-panel.tsx`,
  `routes/admin.tsx`: owner-only Affiliates tab; delivered date; cancel commission on decline/delete; invoice total after discount.
- `src/lib/affiliate.ts` + tests.

## Before going live (in this order)

1. **Run the migration** on the Lovable Cloud database (SQL editor), because Lovable is not syncing this repository.
2. **Publish this code to the Lovable app** too. The admin endpoint and payment webhook run on
   `maqamy-sacred-spaces.lovable.app`, so the Affiliates tab and commission recording only work once Lovable runs this code.
   This needs the Lovable ↔ GitHub connection pointed at this repository.
3. Test end to end with Stripe test mode: apply → approve → open the link in a private window → buy → check Pending.
4. Merge `claude/affiliate-system` into `main` (Vercel deploys maqamy.co).

No new keys or Stripe settings are needed.

## Promotion vouchers

- Admin › **Vouchers** (owner and Sales Team): each voucher is a large card (code, offer, dates, uses, collection)
  with **Who can use it**: all registered accounts, or only the account emails you add. Each email shows
  Registered or Not signed up yet.
- Shoppers type the code in the cart's "Voucher or affiliate code" box. They must be signed in; restricted
  vouchers are checked against the signed-in email; dates, use limit and collection are checked again when
  the order is placed. One code per order: a voucher replaces an affiliate code and vice versa.
- A use counts only when Stripe confirms payment.
- Migration: `supabase/migrations/20261227100000_vouchers.sql` (run after the affiliate migration).

## Safe before the migrations run

Checkout without a code, payments, order status changes and deletes keep working before the two scripts
are run. The new Affiliates, Vouchers and /affiliate screens show but report errors until then.

## Introducers, link names and Collaborate (database script 0013)

- **Introducer:** a new account (under 7 days old) that arrived through an affiliate link, or typed an
  affiliate code at the cart, is saved once with that affiliate as introducer. For 12 months after
  registering, its paid orders credit the introducer's commission (no extra discount), unless another
  affiliate's code was used on that order. Shown on the customer's My orders page, Admin › Customers,
  and the affiliate's "People you introduced" list (first name and initial only).
- **Link name:** chosen at application, locked for 3 months. Then the affiliate can request a new name;
  it works only after the owner approves it in Admin › Affiliates. The old name keeps crediting them
  for 30 days.
- **Menu:** Join Affiliate and Collaborate after Taalim. **Collaborate** (/collaborate) sends partner
  enquiries to Admin › Enquiries (owner and Sales Team).
- Script: `drizzle/migrations/0013_introducers_link_names_enquiries.sql`, applied by Lovable on sync.
