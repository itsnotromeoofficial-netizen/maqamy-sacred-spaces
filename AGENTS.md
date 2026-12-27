<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Shopper confirmation is a local click-only convenience gate shown at sign-up only, not bot-proof authentication; signup and order creation must not depend on AI requests or challenge proofs.
- Sign-up asks only for name, email and password; checkout collects and saves phone and delivery address to the customer's profile before `place_order`, which snapshots them onto the order.
- Typography may use the existing public read-only settings policy when an older hosted admin service lacks its read action; all settings writes remain owner-authorized on the hosted admin endpoint.
- Enforce admin permissions centrally on the server and resolve staff UUID/team on every request; deleted/recreated usernames must not revive old tokens.
- Bind Stripe checkout and webhook updates to the authenticated customer's immutable order snapshot, session ID and environment; never let browser metadata or cart prices establish payment ownership.
- All hosted checkout clients, including editor previews, call the published token-authenticated Lovable payment endpoint; only localhost calls its local handler, because preview hosts have an editor authorization gate and Vercel lacks payment secrets.
- Checkout creates a missing Stripe product/price on demand for admin-added products, keyed by the same lookup slug and the order's snapshot price, so any product the owner adds is payable without manual Stripe setup.
- Keep banner media probing in the browser-side admin input, using native image/video loading so extensionless direct media URLs are detected without server fetches.
- Keep public-page mastheads in SiteHeader with a centred logo and separate navigation row so desktop and mobile share the same brand hierarchy.
- Keep bilingual brand-story paragraphs in a shared browser-safe copy module so the story page renders matching English and Malay narratives.
- Serve the supplied logo as the optimised transparent `public/maqamy-logo.png` (640px, derived from the original asset's pixels to preserve the exact lettering on light and dark placements) so every host, including external deployments, loads the same small file.
- Admin back office runs only via the token-authenticated `/api/public/admin` endpoint on the Lovable-hosted app; other hosts (Vercel) call it cross-origin — they lack the backend service key, so admin logic must never depend on the serving host.
- Rate limiting and brute-force lockout use the `rate_limit_events` table + `rate_limit_hit` SQL function — server workers are stateless, so limits must be durable.

- Store owner-managed typography overrides by semantic text role and independent desktop/mobile sizes; apply only to customer pages so admin controls remain usable, with empty overrides preserving original responsive sizing.
- New orders take sequential `YYYYMMDDNNN` numbers (Malaysia date) from `next_order_number()` and invoices reuse the order number, so tax records trace one reference.
- Replaceable website images resolve through `site_assets` overrides with built-in fallbacks (`useSiteAsset`/`SiteImg`), so the owner can swap any image without code.
- Prayer times come from the official Malaysian zone timetable through the cached `/api/public/waktu-solat` endpoint (browser falls back to the public timetable directly); never compute them on-device and never name the source on the site.
