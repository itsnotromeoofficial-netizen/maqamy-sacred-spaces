import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Copy, Hourglass } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { SiteFooter, SiteHeader } from "@/components/maqamy/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { AFFILIATE_FEE_RM, COMMISSION_LABELS, INTRODUCER_MONTHS, MEMBERSHIP_YEARS, membershipActive, RELEASE_DAYS, REF_DAYS, codeUnlockDate, monthLabel, normaliseCode, recentMonths, validCode, type CommissionStatus } from "@/lib/affiliate";
import { tr, useLang } from "@/lib/i18n";
import { formatRM } from "@/lib/maqamy-products";
import { useCart } from "@/lib/use-cart";
import { StripeEmbeddedCheckout } from "@/components/StripeEmbeddedCheckout";
import { requestAffiliateFee } from "@/lib/checkout-api";
import { getStripeEnvironment } from "@/lib/stripe";

type Affiliate = Tables<"affiliates">;
type Commission = Tables<"affiliate_commissions">;
type Payout = Tables<"affiliate_payouts">;
type Tab = "dashboard" | "orders" | "report" | "payouts" | "bank";
type Monthly = {
  taps: number; orders: number; sales: number; commission: number; voided: number;
  by_week: { week: number; sales: number; commission: number; orders: number }[];
  by_item: { item: string; orders: number; sales: number; commission: number }[];
};

export const Route = createFileRoute("/affiliate")({
  head: () => ({ meta: [
    { title: "Affiliate Partners — MAQAMY" },
    { name: "description", content: "Share MAQAMY prayer spaces and earn commission on every order you refer." },
    { property: "og:title", content: "Become a MAQAMY Affiliate" },
    { property: "og:description", content: "Share MAQAMY prayer spaces and earn commission on every order you refer." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AffiliatePage,
});

const goldLabel = "text-[11px] font-semibold uppercase tracking-[0.3em] text-brand-gold-soft";
const cardClass = "border border-brand-cream/15 bg-brand-forest-soft/60 p-6";

function AffiliatePage() {
  const { itemCount, userEmail, loading, signOut } = useCart();
  const { t } = useLang();
  const [me, setMe] = useState<Affiliate | null | undefined>(undefined);

  const load = async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setMe(null); return; }
    const { data } = await supabase.from("affiliates").select("*").eq("user_id", auth.user.id).maybeSingle();
    setMe(data ?? null);
  };
  useEffect(() => { if (!loading) void load(); }, [loading, userEmail]);

  return (
    <main className="min-h-screen bg-brand-forest text-brand-cream">
      <div className="bg-brand-cream"><SiteHeader tone="dark" itemCount={itemCount} userEmail={userEmail} onSignOut={signOut} /></div>
      <section className="px-5 py-14 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-6xl">
          {loading || me === undefined ? <Spinner /> : !userEmail ? <JoinIntro signedIn={false} /> : !me ? <JoinIntro signedIn onJoined={setMe} /> : me.status === "applied" ? <Waiting me={me} /> : me.status === "rejected" ? (
            <Message title={t("Thank you for applying.", "Terima kasih kerana memohon.")} body={t("We are not able to offer a partnership right now. You are welcome to contact us on WhatsApp.", "Kami tidak dapat menawarkan perkongsian buat masa ini. Anda dialu-alukan menghubungi kami melalui WhatsApp.")} />
          ) : feeDue(me) ? <PayFee me={me} onPaid={load} /> : <Dashboard me={me} onSaved={load} />}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

function Spinner() { return <div className="mx-auto my-24 h-12 w-1 animate-spin-bar bg-brand-gold" />; }

function Message({ title, body }: { title: string; body: string }) {
  return <div className="mx-auto max-w-2xl border-y border-brand-cream/20 py-16 text-center">
    <h1 className="type-heading font-display text-4xl font-light">{title}</h1>
    <p className="type-body mt-4 text-sm leading-7 text-brand-cream/75">{body}</p>
  </div>;
}

/* ---------- 1. Join (register) ---------- */

function JoinIntro({ signedIn, onJoined }: { signedIn: boolean; onJoined?: (a: Affiliate) => void }) {
  const { t } = useLang();
  const steps = [
    // The joining fee is shown only to signed-in members, never on the public page.
    [t("Apply", "Mohon"), signedIn
      ? t(`Tell us about you and choose your code. We review every application. Once approved, a one-time RM${AFFILIATE_FEE_RM} joining fee gives you ${MEMBERSHIP_YEARS} years of membership.`, `Ceritakan tentang anda dan pilih kod anda. Kami menyemak setiap permohonan. Setelah diluluskan, yuran pendaftaran sekali sahaja RM${AFFILIATE_FEE_RM} memberi anda keahlian ${MEMBERSHIP_YEARS} tahun.`)
      : t("Tell us about you and choose your code. We review every application.", "Ceritakan tentang anda dan pilih kod anda. Kami menyemak setiap permohonan.")],
    [t("Share", "Kongsi"), t(`Post your link. Anyone who taps it is credited to you for ${REF_DAYS} days.`, `Kongsi pautan anda. Sesiapa yang menekannya dikreditkan kepada anda selama ${REF_DAYS} hari.`)],
    [t("Earn", "Jana"), t("Earn commission on what your customers pay, paid monthly by bank transfer.", "Jana komisen atas bayaran pelanggan anda, dibayar bulanan melalui pindahan bank.")],
  ];
  return <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-start">
    <div>
      <p className={goldLabel}>{t("Affiliate partners", "Rakan affiliate")}</p>
      <h1 className="type-heading mt-4 font-display text-4xl font-light leading-tight sm:text-5xl">{t("Share a sacred space. Earn with every home it reaches.", "Kongsi ruang suci. Jana pendapatan dengan setiap rumah yang dicapai.")}</h1>
      <ol className="mt-10 space-y-6">{steps.map(([title, body], i) => <li key={title} className="flex gap-5">
        <span className="flex size-10 shrink-0 items-center justify-center border border-brand-gold/60 font-display text-xl text-brand-gold-soft">{i + 1}</span>
        <div><p className="font-display text-2xl">{title}</p><p className="type-body mt-1 text-sm leading-7 text-brand-cream/75">{body}</p></div>
      </li>)}</ol>
    </div>
    {signedIn && onJoined ? <JoinForm onJoined={onJoined} /> : <div className={cardClass}>
      <p className="font-display text-3xl">{t("Start with your MAQAMY account", "Mulakan dengan akaun MAQAMY anda")}</p>
      <p className="type-body mt-3 text-sm leading-7 text-brand-cream/75">{t("Sign in or create a free account, then come back here to apply.", "Log masuk atau cipta akaun percuma, kemudian kembali ke sini untuk memohon.")}</p>
      <Button asChild variant="gold" size="lg" className="mt-6"><Link to="/auth" search={{ redirect: "/affiliate" }}>{t("Sign in to apply", "Log masuk untuk memohon")} <ArrowRight /></Link></Button>
    </div>}
  </div>;
}

function JoinForm({ onJoined }: { onJoined: (a: Affiliate) => void }) {
  const { t } = useLang();
  const [form, setForm] = useState({ fullName: "", phone: "", social: "", plan: "", code: "" });
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const field = "border-brand-cream/25 bg-transparent text-brand-cream placeholder:text-brand-cream/40";
  const labelClass = "grid gap-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-brand-cream/85";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.fullName.trim().length < 2) { toast.error(tr("Enter your full name.", "Masukkan nama penuh anda.")); return; }
    if (form.phone.trim().length < 6) { toast.error(tr("Enter a phone number we can reach.", "Masukkan nombor telefon yang boleh dihubungi.")); return; }
    if (!validCode(form.code)) { toast.error(tr("Choose a code of 3 to 16 letters or numbers.", "Pilih kod 3 hingga 16 huruf atau nombor.")); return; }
    if (!agreed) { toast.error(tr("Please accept the affiliate terms.", "Sila terima terma affiliate.")); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc("affiliate_register", { _full_name: form.fullName, _phone: form.phone, _social: form.social, _plan: form.plan, _code: form.code });
    setBusy(false);
    if (error || !data) { toast.error(error?.message ?? tr("Your application could not be sent.", "Permohonan anda tidak dapat dihantar.")); return; }
    toast.success(tr("Application sent.", "Permohonan dihantar."));
    onJoined(data);
  };

  return <form onSubmit={(e) => void submit(e)} className={`${cardClass} grid gap-5`}>
    <p className="font-display text-3xl">{t("Apply to join", "Mohon untuk menyertai")}</p>
    <label className={labelClass}>{t("Full name", "Nama penuh")}<Input className={field} value={form.fullName} maxLength={100} autoComplete="name" onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
    <label className={labelClass}>{t("Phone (WhatsApp)", "Telefon (WhatsApp)")}<Input className={field} value={form.phone} maxLength={30} inputMode="tel" autoComplete="tel" onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
    <label className={labelClass}>{t("Instagram, TikTok or website", "Instagram, TikTok atau laman web")}<Input className={field} value={form.social} maxLength={200} placeholder="@yourname" onChange={(e) => setForm({ ...form, social: e.target.value })} /></label>
    <label className={labelClass}>{t("How will you share MAQAMY?", "Bagaimana anda akan berkongsi MAQAMY?")}<Textarea className={`${field} min-h-24`} value={form.plan} maxLength={1000} onChange={(e) => setForm({ ...form, plan: e.target.value })} /></label>
    <label className={labelClass}>{t("Choose your code", "Pilih kod anda")}
      <Input className={`${field} uppercase tracking-[0.2em]`} value={form.code} placeholder="AINA" onChange={(e) => setForm({ ...form, code: normaliseCode(e.target.value) })} />
      <span className="text-[11px] font-normal normal-case tracking-normal text-brand-cream/60">{t("Your link will be", "Pautan anda")} maqamy.co/r/{form.code || "CODE"}</span>
    </label>
    <label className="flex items-start gap-3 text-xs leading-6 text-brand-cream/80">
      <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4 accent-[var(--color-brand-gold)]" />
      <span>{t(`I agree to pay the one-time RM${AFFILIATE_FEE_RM} joining fee if approved (${MEMBERSHIP_YEARS} years of membership), that commission is paid on paid, delivered orders after ${RELEASE_DAYS} days, that I cannot earn on my own purchases, and that MAQAMY may pause my link for misleading promotion.`, `Saya bersetuju membayar yuran pendaftaran sekali sahaja RM${AFFILIATE_FEE_RM} jika diluluskan (keahlian ${MEMBERSHIP_YEARS} tahun), bahawa komisen dibayar atas pesanan yang dibayar dan dihantar selepas ${RELEASE_DAYS} hari, bahawa saya tidak boleh menjana atas pembelian sendiri, dan bahawa MAQAMY boleh menggantung pautan saya bagi promosi yang mengelirukan.`)}</span>
    </label>
    <Button type="submit" variant="gold" size="lg" disabled={busy}>{busy ? t("Sending…", "Menghantar…") : t("Send application", "Hantar permohonan")}</Button>
  </form>;
}

/* ---------- 2. Waiting for admin approval ---------- */

function Waiting({ me }: { me: Affiliate }) {
  const { t } = useLang();
  return <div className="mx-auto max-w-2xl border-y border-brand-cream/20 py-16 text-center">
    <Hourglass className="mx-auto size-9 text-brand-gold-soft" />
    <h1 className="type-heading mt-5 font-display text-4xl font-light">{t("Application received.", "Permohonan diterima.")}</h1>
    <p className="type-body mx-auto mt-4 max-w-lg text-sm leading-7 text-brand-cream/75">{t(`Thank you, ${me.full_name}. Our team is reviewing it. Once approved, you pay the one-time RM${AFFILIATE_FEE_RM} joining fee here, then your link maqamy.co/r/${me.code} and code ${me.code} start working and your dashboard opens.`, `Terima kasih, ${me.full_name}. Pasukan kami sedang menyemaknya. Setelah diluluskan, anda membayar yuran pendaftaran sekali sahaja RM${AFFILIATE_FEE_RM} di sini, kemudian pautan maqamy.co/r/${me.code} dan kod ${me.code} akan berfungsi dan papan pemuka anda dibuka.`)}</p>
  </div>;
}

/* ---------- 3. Joining fee (after approval, and to renew) ---------- */

/** Approved but unpaid or expired. Before the fee columns exist in the database, nobody is asked to pay. */
function feeDue(me: Affiliate): boolean {
  return me.status === "active" && "membership_until" in me && !membershipActive(me.membership_until);
}

function PayFee({ me, onPaid }: { me: Affiliate; onPaid: () => Promise<void> }) {
  const { t } = useLang();
  const renewing = Boolean(me.fee_paid_at || me.membership_until);
  const [secret, setSecret] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Back from payment: wait for the payment confirmation to reach us.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("fee") !== "done") return;
    window.history.replaceState(null, "", "/affiliate");
    setConfirming(true);
    let tries = 0;
    const timer = window.setInterval(() => { tries += 1; void onPaid(); if (tries >= 10) { window.clearInterval(timer); setConfirming(false); } }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  const start = async () => {
    setBusy(true);
    try {
      setSecret(await requestAffiliateFee({ returnUrl: `${window.location.origin}/affiliate?fee=done`, environment: getStripeEnvironment() }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tr("Payment could not start.", "Pembayaran tidak dapat dimulakan."));
    } finally { setBusy(false); }
  };

  if (confirming) return <div className="mx-auto max-w-2xl border-y border-brand-cream/20 py-16 text-center">
    <Hourglass className="mx-auto size-9 text-brand-gold-soft" />
    <h1 className="type-heading mt-5 font-display text-4xl font-light">{t("Confirming your payment…", "Mengesahkan pembayaran anda…")}</h1>
    <p className="type-body mx-auto mt-4 max-w-lg text-sm leading-7 text-brand-cream/75">{t("This usually takes a few seconds. Your dashboard opens here as soon as it is confirmed.", "Ini biasanya mengambil beberapa saat. Papan pemuka anda dibuka di sini sebaik sahaja disahkan.")}</p>
  </div>;

  return <div className="mx-auto max-w-2xl">
    <div className="border-y border-brand-cream/20 py-12 text-center">
      <Check className="mx-auto size-9 text-brand-gold-soft" />
      <h1 className="type-heading mt-5 font-display text-4xl font-light">{renewing ? t("Renew your membership", "Perbaharui keahlian anda") : t(`Approved. Welcome, ${me.full_name.split(" ")[0]}.`, `Diluluskan. Selamat datang, ${me.full_name.split(" ")[0]}.`)}</h1>
      <p className="type-body mx-auto mt-4 max-w-lg text-sm leading-7 text-brand-cream/75">{renewing
        ? t(`Your membership has ended, so your link is paused. Pay RM${AFFILIATE_FEE_RM} to continue for another ${MEMBERSHIP_YEARS} years.`, `Keahlian anda telah tamat, jadi pautan anda digantung. Bayar RM${AFFILIATE_FEE_RM} untuk meneruskan selama ${MEMBERSHIP_YEARS} tahun lagi.`)
        : t(`One step left: pay the one-time RM${AFFILIATE_FEE_RM} joining fee. Your link maqamy.co/r/${me.code} and your dashboard switch on as soon as it is paid, for ${MEMBERSHIP_YEARS} years.`, `Tinggal satu langkah: bayar yuran pendaftaran sekali sahaja RM${AFFILIATE_FEE_RM}. Pautan maqamy.co/r/${me.code} dan papan pemuka anda diaktifkan sebaik sahaja dibayar, selama ${MEMBERSHIP_YEARS} tahun.`)}</p>
      {secret ? null : <Button type="button" variant="gold" size="lg" className="mt-8" disabled={busy} onClick={() => void start()}>{busy ? t("Opening payment…", "Membuka pembayaran…") : t(`Pay RM${AFFILIATE_FEE_RM}`, `Bayar RM${AFFILIATE_FEE_RM}`)}</Button>}
    </div>
    {secret ? <div className="mt-8 border border-brand-gold/25 bg-card p-4 text-brand-forest sm:p-8"><StripeEmbeddedCheckout fetchClientSecret={async () => secret} /></div> : null}
  </div>;
}

/* ---------- 4. Dashboard ---------- */

function Dashboard({ me, onSaved }: { me: Affiliate; onSaved: () => Promise<void> }) {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [commissions, setCommissions] = useState<Commission[] | null>(null);
  const [payouts, setPayouts] = useState<Payout[] | null>(null);

  useEffect(() => {
    void supabase.from("affiliate_commissions").select("*").order("created_at", { ascending: false }).limit(500).then(({ data }) => setCommissions(data ?? []));
    void supabase.from("affiliate_payouts").select("*").order("paid_at", { ascending: false }).limit(200).then(({ data }) => setPayouts(data ?? []));
  }, [me.id]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "dashboard", label: t("Dashboard", "Papan pemuka") },
    { id: "orders", label: t("My orders", "Pesanan saya") },
    { id: "report", label: t("Monthly report", "Laporan bulanan") },
    { id: "payouts", label: t("Payouts", "Bayaran") },
    { id: "bank", label: t("Bank details", "Butiran bank") },
  ];

  return <div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className={goldLabel}>{t("Affiliate partner", "Rakan affiliate")}</p>
      {me.status === "paused" ? <span className="border border-brand-gold/50 px-3 py-1 text-xs text-brand-gold-soft">{t("Your link is paused", "Pautan anda digantung")}</span> : null}
    </div>
    <h1 className="type-heading mt-3 font-display text-4xl font-light">{t(`Salam, ${me.full_name.split(" ")[0]}.`, `Salam, ${me.full_name.split(" ")[0]}.`)}</h1>
    {me.membership_until ? <p className="mt-2 text-xs text-brand-cream/65">{t("Member until", "Ahli sehingga")} {new Date(me.membership_until).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" })}</p> : null}
    <nav aria-label={t("Affiliate sections", "Bahagian affiliate")} className="mt-10 flex gap-1 overflow-x-auto border-b border-brand-cream/20">
      {tabs.map((x) => <button key={x.id} type="button" onClick={() => setTab(x.id)} aria-current={tab === x.id ? "page" : undefined} className={`-mb-px whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold transition-colors duration-300 ${tab === x.id ? "border-brand-gold-soft text-brand-gold-soft" : "border-transparent text-brand-cream/65 hover:text-brand-cream"}`}>{x.label}</button>)}
    </nav>
    <div key={tab} className="animate-fade-soft py-10">
      {tab === "dashboard" ? <Overview me={me} commissions={commissions} onTab={setTab} />
        : tab === "orders" ? <OrdersTable commissions={commissions} />
        : tab === "report" ? <MonthlyReport />
        : tab === "payouts" ? <Payouts payouts={payouts} commissions={commissions} />
        : <BankForm me={me} onSaved={onSaved} />}
    </div>
  </div>;
}

function sums(commissions: Commission[] | null) {
  const s = { pending: 0, approved: 0, paid: 0 };
  for (const c of commissions ?? []) if (c.status === "pending" || c.status === "approved" || c.status === "paid") s[c.status] += c.amount;
  return s;
}

function Overview({ me, commissions, onTab }: { me: Affiliate; commissions: Commission[] | null; onTab: (t: Tab) => void }) {
  const { t } = useLang();
  const link = `https://maqamy.co/r/${me.code}`;
  const [copied, setCopied] = useState(false);
  const total = sums(commissions);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }
    catch { toast.error(tr("Copy failed. Select the link and copy it.", "Gagal menyalin. Pilih pautan dan salin.")); }
  };
  return <div className="space-y-8">
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <div className={cardClass}>
        <p className={goldLabel}>{t("Your link", "Pautan anda")}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Input readOnly value={`maqamy.co/r/${me.code}`} aria-label={t("Your affiliate link", "Pautan affiliate anda")} onFocus={(e) => e.currentTarget.select()} className="h-12 min-w-56 flex-1 border-brand-cream/20 bg-brand-forest text-base text-brand-cream" />
          <Button variant="gold" size="lg" className="h-12" onClick={() => void copy()}>{copied ? <><Check /> {t("Copied", "Disalin")}</> : <><Copy /> {t("Copy link", "Salin pautan")}</>}</Button>
        </div>
        <p className="type-body mt-4 text-sm leading-7 text-brand-cream/75">{t(`Or ask shoppers to type ${me.code} at the cart. They get ${me.customer_discount}% off, and you are credited for ${REF_DAYS} days from their first tap.`, `Atau minta pembeli menaip ${me.code} di troli. Mereka mendapat diskaun ${me.customer_discount}%, dan anda dikreditkan selama ${REF_DAYS} hari dari tekanan pertama.`)}</p>
      </div>
      <div className="flex flex-col justify-center bg-brand-cream p-6 text-brand-forest">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#7a5d1c]">{t("Your rate", "Kadar anda")}</p>
        <p className="mt-2 font-display text-5xl">{me.commission_rate}%</p>
        <p className="mt-2 text-sm text-brand-forest/75">{t("of what the customer pays for the items. Paid monthly by bank transfer.", "daripada bayaran pelanggan bagi barangan. Dibayar bulanan melalui pindahan bank.")}</p>
      </div>
    </div>
    <HowItWorks me={me} />
    <LinkName me={me} />
    <div className="grid gap-3 sm:grid-cols-3">
      <Stat title={t("Pending", "Belum selesai")} value={formatRM(total.pending)} note={t(`Released ${RELEASE_DAYS} days after delivery`, `Dilepaskan ${RELEASE_DAYS} hari selepas penghantaran`)} />
      <Stat title={t("Approved", "Diluluskan")} value={formatRM(total.approved)} note={t("In your next payout", "Dalam bayaran seterusnya")} />
      <Stat gold title={t("Paid to you", "Dibayar kepada anda")} value={formatRM(total.paid)} note={t("Since joining", "Sejak menyertai")} />
    </div>
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-3xl font-light">{t("Recent orders", "Pesanan terkini")}</h2>
        <button type="button" onClick={() => onTab("orders")} className="min-h-10 text-sm text-brand-gold-soft underline-offset-4 hover:underline">{t("See all", "Lihat semua")}</button>
      </div>
      <OrdersTable commissions={commissions?.slice(0, 5) ?? null} />
    </div>
    <Introduced />
  </div>;
}

function HowItWorks({ me }: { me: Affiliate }) {
  const { t } = useLang();
  const steps = [
    [t("Share your link", "Kongsi pautan anda"), t(`Friends who tap it, or type ${me.code} at the cart, get ${me.customer_discount}% off.`, `Rakan yang menekannya, atau menaip ${me.code} di troli, mendapat diskaun ${me.customer_discount}%.`)],
    [t("They register", "Mereka mendaftar"), t("A new MAQAMY account made through your link notes you as its introducer.", "Akaun MAQAMY baharu yang dibuat melalui pautan anda mencatat anda sebagai pengenal.")],
    [t("They order", "Mereka membuat pesanan"), t(`You earn ${me.commission_rate}% of what they pay, on their orders for ${INTRODUCER_MONTHS} months after registering. It is approved ${RELEASE_DAYS} days after delivery.`, `Anda menerima ${me.commission_rate}% daripada bayaran mereka, bagi pesanan dalam ${INTRODUCER_MONTHS} bulan selepas mendaftar. Ia diluluskan ${RELEASE_DAYS} hari selepas penghantaran.`)],
    [t("You get paid", "Anda dibayar"), t("Approved commission is transferred to your bank every month.", "Komisen yang diluluskan dipindahkan ke bank anda setiap bulan.")],
  ];
  return <div className="bg-brand-cream p-6 text-brand-forest sm:p-7">
    <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#7a5d1c]">{t("How it works", "Cara ia berfungsi")}</p>
    <ol className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{steps.map(([title, body], i) => <li key={title} className="flex gap-4">
      <span className="flex size-10 shrink-0 items-center justify-center border border-[#b8913a] font-display text-xl text-[#7a5d1c]">{i + 1}</span>
      <div><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-6 text-brand-forest/75">{body}</p></div>
    </li>)}</ol>
  </div>;
}

type CodeRequest = Tables<"affiliate_code_requests">;

function LinkName({ me }: { me: Affiliate }) {
  const { t } = useLang();
  const [pending, setPending] = useState<CodeRequest | null | undefined>(undefined);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const unlock = codeUnlockDate(me.code_set_at);
  const locked = Date.now() < unlock.getTime();
  const unlockText = unlock.toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
  const setText = new Date(me.code_set_at).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
  useEffect(() => {
    void supabase.from("affiliate_code_requests").select("*").eq("status", "pending").maybeSingle().then(({ data }) => setPending(data ?? null));
  }, [me.code]);
  const request = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = normaliseCode(draft);
    if (!validCode(code)) { toast.error(tr("Use 3 to 16 letters or numbers.", "Gunakan 3 hingga 16 huruf atau nombor.")); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc("affiliate_request_code", { _code: code });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setPending(data); setDraft("");
    toast.success(tr("Request sent. MAQAMY will review it.", "Permintaan dihantar. MAQAMY akan menyemaknya."));
  };
  return <div className={cardClass}>
    <p className={goldLabel}>{t("Link name", "Nama pautan")}</p>
    {pending ? <p role="status" className="mt-3 bg-[#4a3d18] p-3 text-sm leading-6 text-[#f0dca4]">{t(`Waiting for MAQAMY approval: maqamy.co/r/${pending.new_code}. Your current link keeps working until it is approved.`, `Menunggu kelulusan MAQAMY: maqamy.co/r/${pending.new_code}. Pautan semasa anda terus berfungsi sehingga diluluskan.`)}</p>
      : locked ? <p className="type-body mt-3 text-sm leading-7 text-brand-cream/75">{t(`You chose ${me.code} on ${setText}. It stays for 3 months. You can ask to change it from ${unlockText}; any change needs MAQAMY approval.`, `Anda memilih ${me.code} pada ${setText}. Ia kekal selama 3 bulan. Anda boleh meminta tukar mulai ${unlockText}; sebarang perubahan memerlukan kelulusan MAQAMY.`)}</p>
      : pending === undefined ? null : <form onSubmit={(e) => void request(e)} className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="new-link-name" className="text-sm text-brand-cream/75">maqamy.co/r/</label>
        <Input id="new-link-name" value={draft} onChange={(e) => setDraft(normaliseCode(e.target.value))} placeholder="NEWNAME" className="h-11 min-w-40 flex-1 border-brand-cream/20 bg-brand-forest uppercase tracking-[0.15em] text-brand-cream" />
        <Button type="submit" variant="cream" className="h-11" disabled={busy || !draft}>{t("Request change", "Minta tukar")}</Button>
        <p className="w-full text-xs text-brand-cream/60">{t("The new name works once MAQAMY approves it. Your old link keeps working for 30 days after that.", "Nama baharu berfungsi setelah MAQAMY meluluskannya. Pautan lama terus berfungsi selama 30 hari selepas itu.")}</p>
      </form>}
  </div>;
}

type IntroducedRow = { member: string; joined: string; orders: number; commission: number; credited_until: string };

function Introduced() {
  const { t } = useLang();
  const [rows, setRows] = useState<IntroducedRow[] | null>(null);
  useEffect(() => { void supabase.rpc("affiliate_introduced").then(({ data }) => setRows((data as IntroducedRow[] | null) ?? [])); }, []);
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
  return <div>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h2 className="font-display text-3xl font-light">{t("People you introduced", "Orang yang anda perkenalkan")}{rows ? ` · ${rows.length}` : ""}</h2>
    </div>
    <p className="mt-1 text-xs text-brand-cream/60">{t("For privacy you see a first name and initial only.", "Demi privasi anda hanya melihat nama pertama dan inisial.")}</p>
    {!rows ? <Spinner /> : !rows.length ? <p className="mt-4 border border-dashed border-brand-cream/25 py-10 text-center text-sm text-brand-cream/65">{t("Nobody yet. New accounts made through your link appear here.", "Belum ada. Akaun baharu melalui pautan anda akan dipaparkan di sini.")}</p> : <div className="mt-4 overflow-x-auto border border-brand-cream/15">
      <table className="w-full min-w-[600px] text-left text-sm">
        <thead><tr className="bg-brand-forest-soft text-[10px] uppercase tracking-[0.2em] text-brand-gold-soft"><th scope="col" className="px-4 py-3">{t("Member", "Ahli")}</th><th scope="col" className="px-4 py-3">{t("Joined", "Menyertai")}</th><th scope="col" className="px-4 py-3">{t("Orders", "Pesanan")}</th><th scope="col" className="px-4 py-3">{t("Your commission", "Komisen anda")}</th><th scope="col" className="px-4 py-3">{t("Credited until", "Dikreditkan sehingga")}</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-brand-cream/10"><td className="px-4 py-3">{r.member}</td><td className="px-4 py-3">{day(r.joined)}</td><td className="px-4 py-3">{r.orders || <span className="text-brand-cream/55">{t("No orders yet", "Belum ada pesanan")}</span>}</td><td className="px-4 py-3">{r.commission ? formatRM(r.commission) : "—"}</td><td className="px-4 py-3">{day(r.credited_until)}</td></tr>)}</tbody>
      </table>
    </div>}
  </div>;
}

function Stat({ title, value, note, gold }: { title: string; value: string; note: string; gold?: boolean }) {
  return <div className={gold ? "bg-maqamy-gold p-5 text-brand-forest" : "bg-brand-forest-soft/60 p-5"}>
    <p className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${gold ? "text-brand-forest/80" : "text-brand-gold-soft"}`}>{title}</p>
    <p className="mt-2 text-3xl font-medium">{value}</p>
    <p className={`mt-1 text-xs ${gold ? "text-brand-forest/75" : "text-brand-cream/60"}`}>{note}</p>
  </div>;
}

const statusClass: Record<CommissionStatus, string> = {
  pending: "bg-[#4a3d18] text-[#f0dca4]", approved: "bg-[#1f5a37] text-[#d3f0dc]", paid: "bg-[#2e4a39] text-brand-cream/85", void: "bg-[#4a2424] text-[#f2c9c9]",
};

function OrdersTable({ commissions }: { commissions: Commission[] | null }) {
  const { t } = useLang();
  if (!commissions) return <Spinner />;
  if (!commissions.length) return <p className="mt-4 border border-dashed border-brand-cream/25 py-12 text-center text-sm text-brand-cream/65">{t("No orders yet. Share your link to get started.", "Belum ada pesanan. Kongsi pautan anda untuk bermula.")}</p>;
  return <div className="mt-4 overflow-x-auto border border-brand-cream/15">
    <table className="w-full min-w-[640px] text-left text-sm">
      <thead><tr className="bg-brand-forest-soft text-[10px] uppercase tracking-[0.2em] text-brand-gold-soft">
        <th scope="col" className="px-4 py-3 font-semibold">{t("Order", "Pesanan")}</th><th scope="col" className="px-4 py-3 font-semibold">{t("Date", "Tarikh")}</th><th scope="col" className="px-4 py-3 font-semibold">{t("Item", "Barang")}</th><th scope="col" className="px-4 py-3 font-semibold">{t("Customer paid", "Bayaran pelanggan")}</th><th scope="col" className="px-4 py-3 font-semibold">{t("Commission", "Komisen")}</th><th scope="col" className="px-4 py-3 font-semibold">{t("Status", "Status")}</th>
      </tr></thead>
      <tbody>{commissions.map((c) => <tr key={c.id} className="border-t border-brand-cream/10">
        <th scope="row" className="px-4 py-3 font-semibold">{c.order_number}</th>
        <td className="px-4 py-3">{new Date(c.created_at).toLocaleDateString("en-MY")}</td>
        <td className="px-4 py-3 text-brand-cream/85">{c.item_summary}</td>
        <td className="px-4 py-3">{formatRM(c.base_amount)}</td>
        <td className="px-4 py-3">{c.status === "void" ? <s>{formatRM(c.amount)}</s> : formatRM(c.amount)}</td>
        <td className="px-4 py-3"><span className={`inline-block whitespace-nowrap px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.15em] ${statusClass[c.status as CommissionStatus] ?? ""}`}>{COMMISSION_LABELS[c.status as CommissionStatus] ?? c.status}</span></td>
      </tr>)}</tbody>
    </table>
    <p className="px-4 py-3 text-xs text-brand-cream/55">{t("Order numbers only. Customer names are never shown to affiliates.", "Nombor pesanan sahaja. Nama pelanggan tidak pernah ditunjukkan kepada affiliate.")}</p>
  </div>;
}

/* ---------- 4. Monthly report ---------- */

function MonthlyReport() {
  const { t } = useLang();
  const months = useMemo(() => recentMonths(Date.now(), 12), []);
  const [month, setMonth] = useState(months[0]!);
  const [data, setData] = useState<Monthly | null>(null);
  useEffect(() => {
    setData(null);
    void supabase.rpc("affiliate_monthly", { _month: month }).then(({ data: result, error }) => {
      if (error) { toast.error(tr("The report could not be loaded.", "Laporan tidak dapat dimuatkan.")); return; }
      setData(result as unknown as Monthly);
    });
  }, [month]);
  const weeks = [1, 2, 3, 4].map((w) => data?.by_week.find((x) => x.week === w) ?? { week: w, sales: 0, commission: 0, orders: 0 });
  const peak = Math.max(1, ...weeks.map((w) => w.commission));

  return <div className="space-y-8">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h2 className="font-display text-3xl font-light">{monthLabel(month)}</h2>
      <select aria-label={t("Month", "Bulan")} value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 border border-brand-cream/25 bg-brand-forest px-3 text-sm text-brand-cream">
        {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
      </select>
    </div>
    {!data ? <Spinner /> : <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat title={t("Link taps", "Tekanan pautan")} value={String(data.taps)} note={t("One per device per day", "Satu bagi setiap peranti sehari")} />
        <Stat title={t("Orders", "Pesanan")} value={String(data.orders)} note={data.taps ? t(`${((data.orders / data.taps) * 100).toFixed(1)}% of taps`, `${((data.orders / data.taps) * 100).toFixed(1)}% daripada tekanan`) : "—"} />
        <Stat title={t("Sales you brought", "Jualan anda")} value={formatRM(data.sales)} note={data.voided ? t(`${data.voided} cancelled`, `${data.voided} dibatalkan`) : t("Paid orders", "Pesanan berbayar")} />
        <Stat gold title={t("Commission earned", "Komisen diperoleh")} value={formatRM(data.commission)} note={t("Before cancellations after this date", "Sebelum pembatalan selepas tarikh ini")} />
      </div>
      <div className={cardClass}>
        <p className={goldLabel}>{t("Commission by week", "Komisen mengikut minggu")}</p>
        <ul className="mt-5 space-y-4">{weeks.map((w) => <li key={w.week} className="grid grid-cols-[5.5rem_1fr_7rem] items-center gap-4 text-sm">
          <span className="text-brand-cream/75">{t(`Week ${w.week}`, `Minggu ${w.week}`)}</span>
          <span className="h-3 bg-brand-cream/10"><span className="block h-3 bg-brand-gold-soft" style={{ width: `${(w.commission / peak) * 100}%` }} /></span>
          <span className="text-right">{formatRM(w.commission)} <span className="text-brand-cream/55">· {w.orders}</span></span>
        </li>)}</ul>
        <p className="mt-4 text-xs text-brand-cream/55">{t("Week 4 includes the last days of the month. The number after each amount is orders.", "Minggu 4 termasuk hari-hari terakhir bulan. Nombor selepas setiap jumlah ialah pesanan.")}</p>
      </div>
      {data.by_item.length ? <div>
        <p className={goldLabel}>{t("What your customers bought", "Apa yang dibeli pelanggan anda")}</p>
        <ul className="mt-4 divide-y divide-brand-cream/10 border-y border-brand-cream/10 text-sm">{data.by_item.map((i) => <li key={i.item} className="flex flex-wrap justify-between gap-3 py-3"><span>{i.item}</span><span className="text-brand-cream/80">{i.orders} × · {formatRM(i.sales)} · <span className="text-brand-gold-soft">{formatRM(i.commission)}</span></span></li>)}</ul>
      </div> : null}
    </>}
  </div>;
}

/* ---------- 5. Payouts ---------- */

function Payouts({ payouts, commissions }: { payouts: Payout[] | null; commissions: Commission[] | null }) {
  const { t } = useLang();
  const total = sums(commissions);
  if (!payouts) return <Spinner />;
  return <div className="space-y-6">
    <div className="grid gap-3 sm:grid-cols-2">
      <Stat title={t("Next payout", "Bayaran seterusnya")} value={formatRM(total.approved)} note={t("Approved commission, paid in the first week of the month", "Komisen diluluskan, dibayar pada minggu pertama bulan")} />
      <Stat gold title={t("Paid to you", "Dibayar kepada anda")} value={formatRM(total.paid)} note={t(`${payouts.length} transfers`, `${payouts.length} pindahan`)} />
    </div>
    {payouts.length === 0 ? <p className="border border-dashed border-brand-cream/25 py-12 text-center text-sm text-brand-cream/65">{t("No payouts yet.", "Belum ada bayaran.")}</p> : <ul className="divide-y divide-brand-cream/10 border-y border-brand-cream/10 text-sm">
      {payouts.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-3 py-4"><span>{new Date(p.paid_at).toLocaleDateString("en-MY", { day: "numeric", month: "long", year: "numeric" })} · <span className="text-brand-cream/70">{t("Ref", "Rujukan")} {p.reference}</span></span><span className="font-semibold">{formatRM(p.amount)}</span></li>)}
    </ul>}
  </div>;
}

/* ---------- 6. Bank details ---------- */

function BankForm({ me, onSaved }: { me: Affiliate; onSaved: () => Promise<void> }) {
  const { t } = useLang();
  const [form, setForm] = useState({ bank: me.bank_name, name: me.bank_account_name, number: me.bank_account_number });
  const [busy, setBusy] = useState(false);
  const field = "border-brand-cream/25 bg-transparent text-brand-cream";
  const labelClass = "grid gap-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-brand-cream/85";
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[0-9 -]{6,30}$/.test(form.number.trim())) { toast.error(tr("Enter the account number using digits only.", "Masukkan nombor akaun dengan digit sahaja.")); return; }
    setBusy(true);
    const { error } = await supabase.rpc("affiliate_save_bank", { _bank: form.bank, _account_name: form.name, _account_number: form.number });
    setBusy(false);
    if (error) { toast.error(tr("Bank details could not be saved.", "Butiran bank tidak dapat disimpan.")); return; }
    toast.success(tr("Bank details saved.", "Butiran bank disimpan."));
    await onSaved();
  };
  return <form onSubmit={(e) => void save(e)} className={`${cardClass} grid max-w-xl gap-5`}>
    <p className="font-display text-3xl">{t("Where we send your commission", "Ke mana kami menghantar komisen anda")}</p>
    <label className={labelClass}>{t("Bank", "Bank")}<Input className={field} value={form.bank} maxLength={80} placeholder="Maybank" onChange={(e) => setForm({ ...form, bank: e.target.value })} /></label>
    <label className={labelClass}>{t("Account holder name", "Nama pemegang akaun")}<Input className={field} value={form.name} maxLength={120} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
    <label className={labelClass}>{t("Account number", "Nombor akaun")}<Input className={field} value={form.number} maxLength={30} inputMode="numeric" onChange={(e) => setForm({ ...form, number: e.target.value })} /></label>
    <Button type="submit" variant="gold" disabled={busy}>{busy ? t("Saving…", "Menyimpan…") : t("Save bank details", "Simpan butiran bank")}</Button>
    <p className="text-xs text-brand-cream/55">{t("Only you and the MAQAMY owner can see these details.", "Hanya anda dan pemilik MAQAMY boleh melihat butiran ini.")}</p>
  </form>;
}
