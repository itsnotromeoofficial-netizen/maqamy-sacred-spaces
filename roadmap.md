# MAQAMY rebuild

## Niizam & Zahraa
- [x] Customer-facing names Niizam (was Noor) and Zahraa (was Janna) with new bilingual copy; internal codes unchanged
- [x] Collections heading "Order and radiance"; site background #F4F0EB
- [ ] Owner: rename the six products in Admin → Products and the Stripe products

## Simplify the website
- [x] Opening logo screen on first visit only (later restored to every visit at the owner's request)
- [x] Detect the phone's language instead of a language pop-up
- [x] Menu: Our story · Collections; My orders under Account; Privacy in the footer
- [x] Shopper check at sign-up only (removed from payment)
- [x] Sign-up asks for name, email, password; phone and address at checkout
- [x] Banner carousel on the home page only
- [x] Retired the old story proposal, the AI shopper-check code and the unused teaser video

## Prayer times & Qiblah
- [x] Phone button shows Prayer times and Qiblah at the top of the column, above WhatsApp
- [x] /waktu-solat: official zone times, live clock, Hijri date, next-prayer countdown, zone picker and location
- [x] /qiblah: live compass with facing confirmation; degrees and distance on desktop

## Interactive story
- [x] Words light up as you read with gold key phrases, tap-to-reveal maqām meaning card, حضور القلب drawn in gold (reduced-motion safe, EN/BM)

## Brand story v2
- [x] Replace the Malaysia-led story (v1) with a brand-led v2 in English and Malay; keep v1 in code and docs/brand-story/

## Mobile polish
- [x] Enlarge phone tap areas for header, menu, footer links and EN/BM to about 44px without changing the layout
- [x] Serve a 5.6 KB optimised logo instead of the 77 KB original

## Contact button
- [x] Floating MAQAMY contact button that opens into WhatsApp, Facebook, Instagram, Threads and YouTube (customer pages only)
- [x] Verify links, open/close and Esc on desktop and mobile

## Privacy page refresh
- [x] Rewrite /privacy to match how the site works (Stripe, admin access, PDPA rights, retention, contact)
- [x] Brand-styled layout: promises, icon cards, trusted-circle tiles, rights tiles, contact card
- [x] Add SSM registration number 202603244326 (003889427-H)

## Banner caption
- [x] Replace the outlined banner title with a clean Aime caption: gold rule, white title, smaller gold subtitle
- [x] Add separate Title and Subtitle fields to Admin → Banners (stored together, no schema change)
- [x] Verify the caption on desktop and mobile

## Order deletion and admin product checkout
- [x] Add owner-only order deletion (with invoice cleanup) to the admin console
- [x] Create Stripe prices on demand for admin-added products so checkout opens
- [x] Verify checkout opens for a newly created product without charging

## Admin status confirmation
- [x] Require a "Confirm to change" step before moving an assigned order to another status

## Image refresh
- [x] Replace home image with the 2nd uploaded image, story page with the 1st, collections page with the 4th
- [x] Use the remaining two uploaded images for other suitable placements
- [x] Verify the swapped images on desktop and mobile

## Admin product save failure
- [x] Diagnose and fix adding/editing products in the admin console
- [x] Verify adding and editing a product end to end

## Checkout recovery
- [x] Fix preview authorization by routing hosted checkout to the published payment service and verify signed-in checkout
- [x] Route payment requests from external hosting to the authenticated Lovable payment service
- [x] Stop stuck checkout states, show payment errors, and allow retrying the same order
- [x] Verify authenticated checkout and error recovery without charging a real card

## Verification and Typography fixes
- [x] Replace AI verification with a click-to-pass check without network requests
- [x] Repair admin Typography loading and verify owner save/persistence plus older-service read fallback
- [x] Verify signup and signed-in checkout no longer depend on AI proofs

## Shopper AI bot checks
- [x] Add single-use shopper challenges and server enforcement at signup/order creation
- [x] Assess aggregate interaction signals with Lovable AI, with retry challenges for uncertain results
- [x] Add bilingual shopper controls and privacy disclosure
- [x] Verify live AI assessment, successful challenge completion and authenticated checkout proof/replay protection

## Security hardening
- [x] Tighten admin permissions and revoke deleted-account sessions
- [x] Harden request validation, media inputs and payment ownership checks
- [x] Add basic automated-form blocking to admin sign-in
- [x] Add in-app shopper challenge verification with AI assessment instead of the previously pending external CAPTCHA
- [x] Verify blocked requests and legitimate admin access

## Admin typography
- [x] Add saved desktop and mobile sizing across customer pages and shared navigation/banners
- [x] Add owner-only controls with preview and reset
- [x] Verify saving, persistence and customer text sizing

## Banner refinements
- [x] Outline banner titles for clear contrast on light and dark media
- [x] Add neat direct-link and upload controls with media detection
- [x] Verify title contrast and admin media selection

- [x] Make the introduction the dedicated home page
- [x] Move the brand story and highlighted PDF wording to its own page
- [x] Move Noor and Janna to a dedicated collections page with uncropped images
- [x] Replace the cart drawer with a full cart page
- [x] Add consistent luxury navigation and update links across existing pages
- [x] Remove every “A-Z” copyright reference
- [x] Verify desktop and mobile pages, cart flow, and metadata

## Brand refresh
- [x] Replace the logo throughout the site with the uploaded logo
- [x] Update the colour-marked home wording in English and Malay
- [x] Replace the story with the supplied brand story in English and Malay
- [x] Check logo, home and story across screen sizes

## GitHub / Vercel sync
- [x] Confirm the latest commit reaches GitHub and triggers the Vercel redeploy

## Desktop presentation
- [x] Centre and enlarge the supplied logo on mobile and desktop
- [x] Refine home composition, navigation and collection controls with restrained animation
- [x] Verify desktop and mobile navigation, logo visibility and edition selection

## Pre-order, audit numbering, site images
- [x] Product availability: Available / Pre-order / Out of stock, set in admin; pre-orders are paid and flagged
- [x] Order no. and invoice no. identical, daily sequence YYYYMMDD### (Malaysia time)
- [x] Admin Assets tab to replace every website image

## Client archive sync
- [x] Import client source without redesigning or changing behavior; preserve platform-managed configuration
- [x] Apply supplied affiliate and voucher database scripts and verify access
- [x] Check imported source, tests, and customer/admin screens

Sync verification: 58 client tests passed; desktop/mobile pages, signed-in affiliate form, owner affiliate reports, and voucher create/edit/delete checked. Application source is byte-identical to the upload except platform-managed generated types and preserved preview auth storage. Client site-assets code emits an uncached server-snapshot warning; left unchanged per the owner’s no-source-change instruction. A paid discounted checkout, commission settlement, and device compass sensors were not exercised.
