# Sale links, vouchers and affiliates (proposal, not built)

**Status:** proposal — build phase by phase when the owner approves. Each phase
changes checkout and the database, so each is shown and confirmed before it
goes live.

## One rule that keeps everything tally

| What | Lives in | Everything else… |
|---|---|---|
| **Code** | GitHub `main` (this repo) | Vercel and Lovable only *build* from it — no settings or logic kept in their dashboards except secret keys. |
| **Data** (vouchers, sale links, affiliates, orders) | The one Lovable Cloud database | The admin console edits it; the website and Stripe read the order snapshot. |
| **Money** | Stripe | Every Stripe payment carries the order number, voucher code and affiliate code in its metadata. |

The **order number** (`YYYYMMDDNNN`) is the thread through all three: the
order row, the Stripe payment, the invoice and the affiliate commission all
quote it.

## The three features, built on one idea: a *code*

A single `promo_codes` table serves all three, so one code can be a voucher,
a sale link and an affiliate's code at the same time (for example `AINA10`
gives the shopper 10% off and credits Aina).

```
promo_codes
  code            text  primary key   -- RAYA26, AINA10 (upper-case)
  kind            voucher | sale | affiliate
  discount_type   percent | fixed | none
  discount_value  numeric             -- 10 = 10% or RM10
  min_spend       numeric
  applies_to      all | collection list | product list
  starts_at / ends_at
  max_uses / max_uses_per_customer
  affiliate_id    → affiliates.id (nullable)
  active          boolean

affiliates
  id, name, email, user_id (their MAQAMY account), commission_percent,
  payout details (bank), status (pending | approved | paused)

orders  (+ new snapshot columns)
  promo_code, discount_amount, affiliate_id, commission_amount

affiliate_ledger
  order_number, affiliate_id, amount, status (pending | approved | paid | void),
  approved_at, paid_at, payout_ref
```

### 1. Vouchers (Phase 1)
- Cart gets a **"Voucher code"** field under the total; it shows the saving
  before checkout.
- The browser only *asks*; `place_order` checks the code on the server (dates,
  limits, minimum spend, products) and **snapshots** the discount onto the
  order. Stripe is charged the snapshot total, never a price from the browser.
- A use is counted only when Stripe confirms payment (webhook), so abandoned
  checkouts don't burn a voucher.

### 2. Sale links (Phase 2)
- `maqamy.co/s/RAYA26` → remembers the code on this device, shows a small gold
  banner "RAYA26 applied · 15% off until 30 April", and opens Collections (or a
  chosen product).
- Same code engine as vouchers, plus start/end dates so a campaign switches on
  and off by itself. Share the link on WhatsApp, Instagram or ads.

### 3. Affiliates (Phase 3)
- Each approved affiliate gets a link `maqamy.co/r/AINA` and, optionally, a
  voucher code. The code is remembered for **30 days** (last click wins).
- When a paid order carries their code, a **pending** commission is written to
  the ledger. It becomes **approved** after the return window (e.g. 14 days),
  then **paid** when the owner records the bank transfer.
- `/affiliate` page for affiliates (signed in): their link, clicks, orders,
  pending / approved / paid totals. No customer names shown.
- Simple application form (`/affiliate/apply`); the owner approves in Admin.

## Admin console (owner-only, on the existing `/api/public/admin` endpoint)
New tabs: **Vouchers & sale links** (create, pause, see uses and sales),
**Affiliates** (approve, set commission, see ledger, mark paid, export CSV for
the accountant). Permissions enforced on the server as today.

## How to keep Vercel, GitHub and the website in step
1. **Fix the Lovable link first.** Lovable appears to be connected to an older
   copy of the repo, so `maqamy-sacred-spaces.lovable.app` never updates.
   Point it at this repo (Lovable → Settings → GitHub) so Lovable, Vercel and
   maqamy.co all build the same `main`.
2. **Database changes only through migrations.** Create each table through
   Lovable so the hosted database gets it, and make sure the SQL lands in
   `supabase/migrations/` in GitHub. Today the repo holds only 4 migrations —
   `orders` and `place_order` exist only in the hosted database — so export the
   current schema into the repo before Phase 1.
3. **Same secret keys everywhere.** List every key name in `.env.example`; set
   the same names in Vercel and Lovable. Stripe *test* keys on preview
   deployments, *live* keys on maqamy.co only.
4. **Branch → preview → main.** Each phase is built on a branch; Vercel's
   preview link is checked with Stripe test mode; merge to `main` to go live.
5. **Monthly check (Admin → Reports).** One screen comparing: paid orders in
   the database vs Stripe payments vs commissions owed. If the three totals
   match, everything is tally.

## Decisions needed before building
- Commission rate (e.g. 8–10%) and return window (14 days?).
- Can a voucher be combined with an affiliate code / another voucher? (Suggest: one code per order.)
- Affiliate payouts: monthly bank transfer, minimum RM50?
- Should vouchers apply to delivery charges?
