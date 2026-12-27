import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";

import { SiteFooter, SiteHeader } from "@/components/maqamy/site-chrome";
import { Button } from "@/components/ui/button";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { StripeEmbeddedCheckout } from "@/components/StripeEmbeddedCheckout";
import { collectionDisplayName, formatRM } from "@/lib/maqamy-products";
import { getStripeEnvironment } from "@/lib/stripe";
import { claimIntroducer, useCart } from "@/lib/use-cart";
import { requestCheckout } from "@/lib/checkout-api";
import { currentRef, discountFor, forgetRef, normaliseCode, rememberRef, validCode } from "@/lib/affiliate";
import { tr, trWord, useLang } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/cart")({
  validateSearch: (search: Record<string, unknown>): { order?: string; payment?: string } => {
    const out: { order?: string; payment?: string } = {};
    if (typeof search['order'] === "string") out['order'] = search['order'];
    if (typeof search['payment'] === "string") out['payment'] = search['payment'];
    return out;
  },
  head: () => ({ meta: [
    { title: "Your Cart — MAQAMY" },
    { name: "description", content: "Review your saved MAQAMY prayer-space collections and complete your purchase with secure payment." },
    { property: "og:title", content: "Your Cart — MAQAMY" },
    { property: "og:description", content: "Your selected MAQAMY prayer-space collections." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CartPage,
});

function CartPage() {
  const { order: returnedOrder, payment: returnedPayment } = Route.useSearch();
  const { cart, total, itemCount, userEmail, loading, updateQuantity, removeItem, signOut, reload } = useCart();
  const [placing, setPlacing] = useState(false);
  const { t, lang } = useLang();
  const details = useDeliveryDetails(Boolean(userEmail));
  const [placed, setPlaced] = useState<string | null>(returnedPayment === "retry" ? returnedOrder ?? null : null);
  const [checkoutSecret, setCheckoutSecret] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const affiliate = useAffiliateCode(total);

  const placeOrder = async () => {
    setPlacing(true);
    setPaymentError(null);
    try {
      const environment = getStripeEnvironment();
      let orderNumber = placed;
      if (!orderNumber) {
        // Save the delivery details first; the order keeps a copy of them.
        const saved = await details.save();
        if (!saved) return;
        const { data, error } = await supabase.rpc("place_order").abortSignal(AbortSignal.timeout(30_000));
        if (error || typeof data !== "string") throw new Error(error?.message ?? t("Your order could not be placed. Please try again.", "Pesanan anda tidak dapat dibuat. Sila cuba lagi."));
        orderNumber = data;
        setPlaced(orderNumber);
        // Attach the affiliate code before payment starts; the server checks it again.
        if (affiliate.applied) {
          const attached = affiliate.applied.kind === "voucher"
            ? await supabase.rpc("attach_voucher_to_order", { _order_number: orderNumber, _code: affiliate.applied.code })
            : await supabase.rpc("attach_affiliate_to_order", { _order_number: orderNumber, _code: affiliate.applied.code });
          if (attached.error) toast.error(attached.error.message || t("The code could not be used. Your order continues without it.", "Kod tidak dapat digunakan. Pesanan anda diteruskan tanpanya."));
        }
      }
      const secret = await requestCheckout({
        orderNumber,
        returnUrl: `${window.location.origin}/cart?order=${orderNumber}&payment=returned&session_id={CHECKOUT_SESSION_ID}`,
        environment,
      });
      setCheckoutSecret(secret);
      void reload();
    } catch (error) {
      const message = error instanceof Error ? error.message : t("Payment could not begin. Please try again.", "Pembayaran tidak dapat dimulakan. Sila cuba lagi.");
      setPaymentError(message);
      toast.error(message);
    } finally { setPlacing(false); }
  };

  const returned = returnedOrder && returnedPayment === "returned";

  return (
    <main className="min-h-screen bg-brand-cream text-brand-forest">
      <PaymentTestModeBanner />
      <SiteHeader tone="dark" itemCount={itemCount} userEmail={userEmail} onSignOut={signOut} />
      <section className="px-5 py-16 sm:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <p className="type-label text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{t("Your selection", "Pilihan anda")}</p>
          <h1 className="type-heading mt-4 font-display text-3xl font-light leading-tight sm:text-4xl">{t("The cart.", "Troli.")}</h1>
          <p className="type-body mt-6 max-w-xl text-sm leading-7 text-muted-foreground">{t("A considered overview of the prayer spaces you have selected for your home.", "Gambaran teliti ruang solat yang telah anda pilih untuk rumah anda.")}</p>
          {loading ? <div className="mx-auto my-24 h-12 w-1 animate-spin-bar bg-brand-gold" /> : returned ? (
            <OrderReturned orderNumber={returnedOrder ?? ""} />
          ) : checkoutSecret && placed ? (
            <div className="animate-fade-soft mt-14">
              <div className="mb-10 border-y border-brand-gold/25 py-10 text-center">
                <p className="type-label text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">{t("Order received", "Pesanan diterima")}</p>
                <h2 className="type-heading mt-4 font-display text-3xl font-light">{placed}</h2>
                <p className="type-body mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground">{t("One step remains — complete your payment below to confirm the order.", "Tinggal satu langkah — lengkapkan pembayaran anda di bawah untuk mengesahkan pesanan.")}</p>
              </div>
              <div className="border border-brand-gold/25 bg-card p-4 shadow-gold sm:p-8">
                <StripeEmbeddedCheckout
                  fetchClientSecret={async () => checkoutSecret}
                />
              </div>
            </div>
          ) : placed ? (
            <div className="mt-14 border-y border-brand-gold/25 py-12 text-center">
              <h2 className="type-heading font-display text-3xl">{placed}</h2>
              <p className="type-body mt-4 text-sm">{t("Your order is saved. Payment has not been completed.", "Pesanan anda disimpan. Pembayaran belum selesai.")}</p>
              {paymentError ? <p role="alert" className="mx-auto mt-4 max-w-xl text-sm text-destructive">{paymentError}</p> : null}
              <Button variant="gold" className="mt-6" disabled={placing} onClick={() => void placeOrder()}>{placing ? t("Preparing payment…", "Menyediakan pembayaran…") : t("Retry payment", "Cuba pembayaran semula")} <ArrowRight /></Button>
            </div>
          ) : !userEmail ? <SignedOut /> : cart.length === 0 ? <EmptyCart /> : (
            <div className="mt-14 grid gap-10 lg:grid-cols-[1.4fr_0.6fr] lg:items-start">
              <div className="space-y-4">
                {cart.map((item) => (
                  <article key={item.id} className="grid gap-5 border border-brand-gold/25 bg-card p-5 shadow-gold sm:grid-cols-[1fr_auto] sm:items-center sm:p-7">
                    <div><p className="type-label text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{t(`${item.package} edition`, `Edisi ${trWord(item.package, lang)}`)}</p><h2 className="type-heading mt-2 font-display text-4xl font-light">{collectionDisplayName(item.collection)}</h2><p className="mt-3 text-sm text-muted-foreground type-price">{formatRM(item.unit_price)} {item.package === "Bespoke" ? t("starting price", "harga permulaan") : t("per set", "setiap set")}</p></div>
                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="flex items-center border border-brand-gold/25"><Button variant="ghost" size="icon" aria-label="Decrease quantity" onClick={() => void updateQuantity(item, item.quantity - 1)}><Minus /></Button><span className="type-body w-10 text-center text-sm font-bold">{item.quantity}</span><Button variant="ghost" size="icon" aria-label="Increase quantity" disabled={item.quantity >= 10} onClick={() => void updateQuantity(item, item.quantity + 1)}><Plus /></Button></div>
                      <p className="min-w-28 text-right font-bold type-price">{formatRM(item.unit_price * item.quantity)}{item.package === "Bespoke" ? "+" : ""}</p>
                      <Button variant="ghost" size="icon" aria-label={`Remove ${collectionDisplayName(item.collection)} ${item.package}`} onClick={() => void removeItem(item.id)}><Trash2 /></Button>
                    </div>
                  </article>
                ))}
              </div>
              <aside className="border border-brand-gold/30 bg-brand-forest p-6 text-brand-cream lg:sticky lg:top-8">
                <p className="type-label text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold-soft">{t("Summary", "Ringkasan")}</p>
                <AffiliateCodeBox state={affiliate} total={total} />
                {affiliate.applied ? <div className="mt-6 flex items-baseline justify-between text-sm text-brand-gold-soft"><span>{affiliate.applied.kind === "voucher" ? t(`Voucher ${affiliate.applied.code}`, `Baucar ${affiliate.applied.code}`) : `Affiliate ${affiliate.applied.code} (−${affiliate.applied.percent}%)`}</span><span>− {formatRM(codeDiscount(affiliate.applied, total))}</span></div> : null}
                <div className="mt-8 flex items-baseline justify-between border-b border-brand-cream/20 pb-6"><span className="type-body text-sm">{t("Estimated total", "Anggaran jumlah")}</span><strong className="font-display text-4xl type-price">{formatRM(total - (affiliate.applied ? codeDiscount(affiliate.applied, total) : 0))}+</strong></div>
                <p className="type-body mt-5 text-xs leading-6 text-brand-cream/70">{t("You will receive an order number instantly, then complete payment securely on this page. Our team reviews every order before it is prepared.", "Anda akan menerima nombor pesanan serta-merta, kemudian lengkapkan pembayaran dengan selamat di halaman ini. Pasukan kami menyemak setiap pesanan sebelum ia disediakan.")}</p>
                <DeliveryDetailsForm details={details} />
                {paymentError ? <p role="alert" className="mt-4 text-sm text-brand-cream">{paymentError}</p> : null}
                <Button variant="gold" size="lg" className="mt-8 w-full" disabled={placing || !details.loaded} onClick={() => void placeOrder()}>{placing ? t("Preparing payment…", "Menyediakan pembayaran…") : t("Place order & pay", "Buat pesanan & bayar")} <ArrowRight /></Button>
              </aside>
            </div>
          )}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

function SignedOut() { const { t } = useLang(); return <div className="mt-14 border-y border-brand-gold/25 py-20 text-center"><UserRound className="mx-auto size-9 text-brand-gold" /><h2 className="type-heading mt-5 font-display text-4xl font-light">{t("Your private cart begins with an account.", "Troli peribadi anda bermula dengan akaun.")}</h2><p className="type-body mx-auto mt-4 max-w-md text-sm leading-7 text-muted-foreground">{t("Register with your name and email to save your selections.", "Daftar dengan nama dan e-mel anda untuk menyimpan pilihan anda.")}</p><Button asChild variant="gold" size="lg" className="mt-7"><Link to="/auth" search={{ redirect: "/cart" }}>{t("Register or sign in", "Daftar atau log masuk")} <ArrowRight /></Link></Button></div>; }
function EmptyCart() { const { t } = useLang(); return <div className="mt-14 border-y border-brand-gold/25 py-20 text-center"><ShoppingBag className="mx-auto size-9 text-brand-gold" /><h2 className="type-heading mt-5 font-display text-4xl font-light">{t("Your cart is ready for a collection.", "Troli anda sedia untuk sebuah koleksi.")}</h2><Button asChild variant="maqamy" size="lg" className="mt-7"><Link to="/collections">{t("Explore Collections", "Terokai Koleksi")} <ArrowRight /></Link></Button></div>; }

function OrderPlaced({ number }: { number: string }) { const { t } = useLang(); return <div className="animate-fade-soft mt-14 border-y border-brand-gold/25 py-20 text-center"><p className="type-label text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">{t("Order received", "Pesanan diterima")}</p><h2 className="type-heading mt-5 font-display text-3xl font-light">{number}</h2><p className="type-body mx-auto mt-4 max-w-md text-sm leading-7 text-muted-foreground">{t("Thank you. Our team will review and approve your order shortly. Keep this number — you can follow every step on your orders page.", "Terima kasih. Pasukan kami akan menyemak dan meluluskan pesanan anda tidak lama lagi. Simpan nombor ini — anda boleh mengikuti setiap langkah di halaman pesanan anda.")}</p><Button asChild variant="gold" size="lg" className="mt-7"><Link to="/orders">{t("Track my orders", "Jejak pesanan saya")} <ArrowRight /></Link></Button></div>; }

function OrderReturned({ orderNumber }: { orderNumber: string }) { const { t } = useLang(); return <div className="animate-fade-soft mt-14 border-y border-brand-gold/25 py-20 text-center"><p className="type-label text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">{t("Payment complete", "Pembayaran selesai")}</p><h2 className="type-heading mt-5 font-display text-3xl font-light">{orderNumber}</h2><p className="type-body mx-auto mt-4 max-w-md text-sm leading-7 text-muted-foreground">{t("Thank you — your payment has been received and your order is now awaiting our team's approval. Keep this number — you can follow every step on your orders page.", "Terima kasih — pembayaran anda telah diterima dan pesanan anda kini menunggu kelulusan pasukan kami. Simpan nombor ini — anda boleh mengikuti setiap langkah di halaman pesanan anda.")}</p><Button asChild variant="gold" size="lg" className="mt-7"><Link to="/orders">{t("Track my orders", "Jejak pesanan saya")} <ArrowRight /></Link></Button></div>; }

/* ---------- Delivery details (collected at checkout) ---------- */

const NOT_PROVIDED = "Not provided";
type Details = { fullName: string; phone: string; address: string };

const detailsSchema = () => z.object({
  fullName: z.string().trim().min(2, tr("Enter your full name", "Masukkan nama penuh anda")).max(100, tr("Name is too long", "Nama terlalu panjang")),
  phone: z.string().trim().min(7, tr("Enter a valid phone number", "Masukkan nombor telefon yang sah")).max(30, tr("Phone number is too long", "Nombor telefon terlalu panjang")),
  address: z.string().trim().min(8, tr("Enter your full delivery address", "Masukkan alamat penghantaran penuh anda")).max(500, tr("Address is too long", "Alamat terlalu panjang")),
});

/** The signed-in customer's saved delivery details, editable and saved before an order is placed. */
function useDeliveryDetails(signedIn: boolean) {
  const [values, setValues] = useState<Details>({ fullName: "", phone: "", address: "" });
  const [original, setOriginal] = useState<Details | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data } = await supabase.from("profiles").select("full_name, phone, address").eq("id", auth.user.id).maybeSingle();
      if (!alive) return;
      const clean = (v: string | null | undefined) => (v && v !== NOT_PROVIDED && v !== "Customer" ? v : "");
      const next = { fullName: clean(data?.full_name), phone: clean(data?.phone), address: clean(data?.address) };
      setValues(next);
      setOriginal(next);
      setLoaded(true);
    })();
    return () => { alive = false; };
  }, [signedIn]);

  const save = async (): Promise<boolean> => {
    const parsed = detailsSchema().safeParse(values);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? tr("Check your delivery details.", "Semak butiran penghantaran anda.")); return false; }
    const next = parsed.data;
    if (original && next.fullName === original.fullName && next.phone === original.phone && next.address === original.address) return true;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { toast.error(tr("Please sign in again.", "Sila log masuk semula.")); return false; }
    const { error } = await supabase.from("profiles").update({ full_name: next.fullName, phone: next.phone, address: next.address }).eq("id", auth.user.id);
    if (error) { toast.error(tr("Your delivery details could not be saved.", "Butiran penghantaran anda tidak dapat disimpan.")); return false; }
    setOriginal(next);
    return true;
  };

  return { values, setValues, loaded, save };
}

function DeliveryDetailsForm({ details }: { details: ReturnType<typeof useDeliveryDetails> }) {
  const { t } = useLang();
  const set = (key: keyof Details) => (e: { target: { value: string } }) => details.setValues((v) => ({ ...v, [key]: e.target.value }));
  const field = "mt-1.5 border-brand-cream/25 bg-brand-cream/95 text-brand-forest";
  return (
    <div className="mt-8 space-y-4 border-t border-brand-cream/20 pt-6">
      <p className="type-label text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold-soft">{t("Delivery details", "Butiran penghantaran")}</p>
      <label className="block text-xs text-brand-cream/80">{t("Full name", "Nama penuh")}
        <Input value={details.values.fullName} onChange={set("fullName")} autoComplete="name" className={field} />
      </label>
      <label className="block text-xs text-brand-cream/80">{t("Phone number", "Nombor telefon")}
        <Input type="tel" value={details.values.phone} onChange={set("phone")} autoComplete="tel" inputMode="tel" className={field} />
      </label>
      <label className="block text-xs text-brand-cream/80">{t("Delivery address", "Alamat penghantaran")}
        <Textarea value={details.values.address} onChange={set("address")} autoComplete="street-address" rows={3} className={field} />
      </label>
      <p className="text-[11px] leading-5 text-brand-cream/60">{t("Saved to your account for next time.", "Disimpan dalam akaun anda untuk kali seterusnya.")}</p>
    </div>
  );
}

/* ---------- Voucher or affiliate code (typed, or from a maqamy.co/r/CODE link) ---------- */

type AppliedCode = { kind: "affiliate"; code: string; percent: number } | { kind: "voucher"; code: string; discount: number; label: string };

function codeDiscount(applied: AppliedCode, total: number) {
  return applied.kind === "voucher" ? Math.min(applied.discount, total) : discountFor(total, applied.percent);
}

function useAffiliateCode(total: number) {
  const [input, setInput] = useState("");
  const [applied, setApplied] = useState<AppliedCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const check = async (raw: string, quiet = false, affiliateOnly = false) => {
    const code = normaliseCode(raw);
    if (!validCode(code)) { if (!quiet) setError(tr("Enter a valid code.", "Masukkan kod yang sah.")); return; }
    setChecking(true); setError(null);
    try {
      // Promotion vouchers first; they need a signed-in account and are checked against its email.
      if (!affiliateOnly) {
        const voucher = await supabase.rpc("voucher_check", { _code: code });
        const row = Array.isArray(voucher.data) ? voucher.data[0] : null;
        if (row) {
          setApplied({ kind: "voucher", code: row.code, discount: row.discount, label: row.offer_type === "percent" ? `${row.offer_value}%` : formatRM(row.offer_value) });
          setInput(row.code);
          forgetRef();
          return;
        }
        // A voucher that exists but cannot be used gives its reason; a missing function means vouchers are not set up yet.
        if (voucher.error && voucher.error.code !== "PGRST202" && voucher.error.code !== "42883") {
          setApplied(null);
          if (!quiet) setError(voucher.error.message || tr("That code cannot be used.", "Kod itu tidak boleh digunakan."));
          return;
        }
      }
      const { data, error: rpcError } = await supabase.rpc("affiliate_public", { _code: code });
      const row = Array.isArray(data) ? data[0] : null;
      if (rpcError || !row) {
        setApplied(null);
        if (!quiet) setError(tr("That code is not valid.", "Kod itu tidak sah."));
        else forgetRef();
        return;
      }
      setApplied({ kind: "affiliate", code: row.code, percent: Number(row.customer_discount) });
      setInput(row.code);
      rememberRef(row.code);
      // A new account that types an affiliate code is introduced by that affiliate.
      void supabase.auth.getUser().then(({ data: u }) => { if (u.user) void claimIntroducer(u.user.id); });
    } finally { setChecking(false); }
  };

  useEffect(() => {
    const ref = currentRef();
    if (ref) { setInput(ref.code); void check(ref.code, true, true); }
  }, []);
  // A voucher's ringgit discount depends on the cart, so re-check it when the cart changes.
  useEffect(() => {
    if (applied?.kind === "voucher") void check(applied.code);
  }, [total]);

  const remove = () => { setApplied(null); setInput(""); setError(null); forgetRef(); };
  return { input, setInput, applied, error, checking, check, remove };
}

function AffiliateCodeBox({ state, total }: { state: ReturnType<typeof useAffiliateCode>; total: number }) {
  const { t } = useLang();
  const a = state.applied;
  if (a) return <div className="mt-6 border border-brand-gold/40 px-4 py-3 text-xs leading-6 text-brand-cream/85">
    <span className="text-brand-gold-soft">{a.code}</span> {a.kind === "voucher"
      ? t(`applied · you save ${formatRM(codeDiscount(a, total))}.`, `digunakan · jimat ${formatRM(codeDiscount(a, total))}.`)
      : t(`applied · ${a.percent}% off, you save ${formatRM(codeDiscount(a, total))}.`, `digunakan · diskaun ${a.percent}%, jimat ${formatRM(codeDiscount(a, total))}.`)}
    <button type="button" onClick={state.remove} className="ml-2 min-h-8 underline underline-offset-4 hover:text-brand-gold-soft">{t("Remove", "Buang")}</button>
  </div>;
  return <form className="mt-6" onSubmit={(e) => { e.preventDefault(); void state.check(state.input); }}>
    <label htmlFor="affiliate-code" className="type-label text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-gold-soft">{t("Voucher or affiliate code", "Kod baucar atau affiliate")}</label>
    <div className="mt-2 flex gap-2">
      <Input id="affiliate-code" value={state.input} onChange={(e) => state.setInput(normaliseCode(e.target.value))} placeholder="RAYA10" autoComplete="off" className="border-brand-cream/25 bg-transparent uppercase tracking-[0.15em] text-brand-cream placeholder:text-brand-cream/40" />
      <Button type="submit" variant="cream" size="sm" className="h-10" disabled={state.checking || !state.input}>{state.checking ? "…" : t("Apply", "Guna")}</Button>
    </div>
    {state.error ? <p role="alert" className="mt-2 text-xs text-brand-cream">{state.error}</p> : null}
    <p className="mt-2 text-[11px] leading-5 text-brand-cream/55">{t("One code per order.", "Satu kod bagi setiap pesanan.")}</p>
  </form>;
}
