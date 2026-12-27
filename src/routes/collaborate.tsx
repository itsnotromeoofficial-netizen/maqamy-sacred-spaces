import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { SiteFooter, SiteHeader } from "@/components/maqamy/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { PARTNER_KEYS, PARTNER_TYPES, type PartnerType } from "@/lib/enquiries";
import { tr, useLang } from "@/lib/i18n";
import { useCart } from "@/lib/use-cart";

export const Route = createFileRoute("/collaborate")({
  head: () => ({ meta: [
    { title: "Collaborate — MAQAMY" },
    { name: "description", content: "Work with MAQAMY: interior designers, mosques and surau, corporate and hospitality, gifting and bulk orders." },
    { property: "og:title", content: "Collaborate with MAQAMY" },
    { property: "og:description", content: "Build sacred spaces, together. Partner enquiries for designers, mosques, businesses and gifting." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CollaboratePage,
});

const enquirySchema = () => z.object({
  type: z.enum(PARTNER_KEYS as [PartnerType, ...PartnerType[]]),
  name: z.string().trim().min(2, tr("Please add your name.", "Sila masukkan nama anda.")).max(100),
  company: z.string().trim().max(120),
  email: z.string().trim().email(tr("Enter a valid email.", "Masukkan e-mel yang sah.")).max(254),
  phone: z.string().trim().max(30),
  message: z.string().trim().min(10, tr("Tell us a little about the project (at least 10 characters).", "Ceritakan sedikit tentang projek (sekurang-kurangnya 10 aksara).")).max(2000),
});

const label = "type-label text-[11px] font-semibold uppercase tracking-[0.35em] text-[#7a5d1c]";
const fieldLabel = "grid gap-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-brand-forest/75";

function CollaboratePage() {
  const { itemCount, userEmail, signOut } = useCart();
  const { t, lang } = useLang();
  const [form, setForm] = useState({ type: "designer" as PartnerType, name: "", company: "", email: "", phone: "", message: "" });
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (userEmail) setForm((f) => (f.email ? f : { ...f, email: userEmail })); }, [userEmail]);
  const pick = (type: PartnerType) => {
    setForm((f) => ({ ...f, type }));
    document.getElementById("enquiry")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const name = (k: PartnerType) => (lang === "ms" ? PARTNER_TYPES[k].ms : PARTNER_TYPES[k].en);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = enquirySchema().safeParse(form);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? tr("Check the form.", "Semak borang.")); return; }
    setBusy(true);
    const d = parsed.data;
    const { error } = await supabase.rpc("submit_enquiry", { _type: d.type, _name: d.name, _company: d.company, _email: d.email, _phone: d.phone, _message: d.message });
    setBusy(false);
    if (error) { toast.error(error.message || tr("Your enquiry could not be sent. Please try WhatsApp.", "Pertanyaan anda tidak dapat dihantar. Sila cuba WhatsApp.")); return; }
    setSent(d.name.split(/\s+/)[0] ?? d.name);
  };

  const steps = [
    [t("Tell us", "Beritahu kami"), t("Send the enquiry below: who you are, the space and how many units.", "Hantar pertanyaan di bawah: siapa anda, ruang dan bilangan unit.")],
    [t("We talk", "Kita berbincang"), t("Our team replies within 2 working days by email or WhatsApp.", "Pasukan kami membalas dalam 2 hari bekerja melalui e-mel atau WhatsApp.")],
    [t("Proposal", "Cadangan"), t("Collections, sizes, finishes and partner pricing, in one quotation.", "Koleksi, saiz, kemasan dan harga rakan kongsi, dalam satu sebut harga.")],
    [t("Delivered", "Dihantar"), t("We deliver and set up, with care after installation.", "Kami menghantar dan memasang, dengan penjagaan selepas pemasangan.")],
  ];

  return (
    <main className="flex min-h-screen flex-col bg-brand-cream text-brand-forest">
      <SiteHeader tone="dark" itemCount={itemCount} userEmail={userEmail} onSignOut={signOut} />

      <section className="px-5 pb-16 pt-20 text-center sm:px-8 lg:pb-20 lg:pt-28">
        <div className="maqamy-arrival mx-auto max-w-2xl">
          <p className={label}>{t("Collaborate", "Kolaborasi")}</p>
          <p lang="ar" dir="rtl" className="mt-6 font-display text-5xl leading-snug text-[#8a6a24] sm:text-6xl">تَعَاوُن</p>
          <p lang="ar-Latn" className="mt-2 font-display text-lg italic tracking-wide text-[#7a5d1c]">ta’āwun</p>
          <h1 className="type-heading mt-8 font-display text-4xl font-light sm:text-5xl"><span className="italic">{t("Build sacred spaces, together.", "Membina ruang suci, bersama.")}</span></h1>
          <p className="type-body mx-auto mt-8 max-w-xl text-base leading-8 text-brand-forest/75 sm:text-lg">{t("We work with designers, mosques, businesses and organisations to bring calm, beautiful prayer spaces to more homes, offices and communities.", "Kami bekerjasama dengan pereka, masjid, perniagaan dan organisasi untuk membawa ruang solat yang tenang dan indah ke lebih banyak rumah, pejabat dan komuniti.")}</p>
        </div>
      </section>

      <section className="px-5 pb-20 sm:px-8">
        <div className="mx-auto grid max-w-7xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PARTNER_KEYS.map((k, i) => {
            const on = form.type === k;
            return <button key={k} type="button" onClick={() => pick(k)} aria-pressed={on} className={`flex min-h-64 flex-col gap-4 border p-7 text-left transition-colors duration-300 ${on ? "border-brand-forest bg-brand-forest text-brand-cream" : "border-brand-gold/30 bg-white hover:border-brand-gold"}`}>
              <span className={`font-display text-4xl leading-none ${on ? "text-brand-gold-soft" : "text-[#7a5d1c]"}`}>0{i + 1}</span>
              <span className="font-display text-2xl leading-tight">{name(k)}</span>
              <span className="text-sm leading-7 opacity-80">{lang === "ms" ? PARTNER_TYPES[k].text[1] : PARTNER_TYPES[k].text[0]}</span>
              <span className={`mt-auto text-[11px] font-semibold uppercase tracking-[0.2em] ${on ? "text-brand-gold-soft" : "text-[#7a5d1c]"}`}>{lang === "ms" ? PARTNER_TYPES[k].cta[1] : PARTNER_TYPES[k].cta[0]}</span>
            </button>;
          })}
        </div>
      </section>

      <section className="bg-brand-forest px-5 py-16 text-brand-cream sm:px-8 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <p className="text-center text-[11px] font-semibold uppercase tracking-[0.35em] text-brand-gold-soft">{t("How we work together", "Cara kita bekerjasama")}</p>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">{steps.map(([title, body], i) => <li key={title} className="border-t border-brand-cream/20 pt-5">
            <p className="font-display text-3xl text-brand-gold-soft">{i + 1} · {title}</p>
            <p className="type-body mt-3 text-sm leading-7 text-brand-cream/75">{body}</p>
          </li>)}</ol>
        </div>
      </section>

      <section id="enquiry" className="scroll-mt-6 px-5 py-20 sm:px-8 lg:py-24">
        <div className="mx-auto grid max-w-7xl items-start gap-12 lg:grid-cols-[1fr_1.25fr]">
          <div>
            <p className={label}>{t("Enquiry", "Pertanyaan")}</p>
            <h2 className="type-heading mt-4 font-display text-4xl font-light leading-tight">{t("Let’s begin a conversation.", "Mari mulakan perbualan.")}</h2>
            <p className="type-body mt-5 text-base leading-8 text-brand-forest/75">{t("Prefer to chat? Message us on WhatsApp and mention “Collaborate”.", "Lebih suka berbual? Hantar mesej WhatsApp dan sebut “Kolaborasi”.")}</p>
            <div className="mt-8 border border-brand-gold/30 bg-white p-6">
              <p className="font-display text-2xl">{t("Want to earn by sharing MAQAMY?", "Mahu menjana pendapatan dengan berkongsi MAQAMY?")}</p>
              <p className="type-body mt-2 text-sm leading-7 text-brand-forest/75">{t("Individuals and creators can join our affiliate programme instead: share a link and earn on every order.", "Individu dan pencipta kandungan boleh menyertai program affiliate kami: kongsi pautan dan jana pendapatan atas setiap pesanan.")}</p>
              <Link to="/affiliate" className="mt-4 inline-flex min-h-10 items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#7a5d1c] hover:underline">{t("Join Affiliate", "Sertai Affiliate")} <ArrowRight className="size-4" /></Link>
            </div>
          </div>

          {sent ? <div role="status" className="animate-fade-soft border border-brand-gold/30 bg-white p-10 text-center">
            <Check className="mx-auto size-9 text-[#7a5d1c]" />
            <p className="mt-4 font-display text-4xl">{t(`Thank you, ${sent}.`, `Terima kasih, ${sent}.`)}</p>
            <p className="type-body mx-auto mt-4 max-w-md text-base leading-8 text-brand-forest/75">{t(`Your enquiry as ${name(form.type)} has reached the MAQAMY team. We will reply within 2 working days.`, `Pertanyaan anda sebagai ${name(form.type)} telah sampai kepada pasukan MAQAMY. Kami akan membalas dalam 2 hari bekerja.`)}</p>
            <Button variant="ghost" className="mt-6" onClick={() => { setSent(null); setForm((f) => ({ ...f, message: "" })); }}>{t("Send another", "Hantar lagi")}</Button>
          </div> : <form onSubmit={(e) => void send(e)} className="grid gap-5 border border-brand-gold/30 bg-white p-6 sm:grid-cols-2 sm:p-8">
            <label className={fieldLabel}>{t("Full name", "Nama penuh")}<Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" required className="h-12 text-base normal-case tracking-normal" /></label>
            <label className={fieldLabel}>{t("Company or organisation", "Syarikat atau organisasi")}<Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder={t("Optional", "Pilihan")} autoComplete="organization" className="h-12 text-base normal-case tracking-normal" /></label>
            <label className={fieldLabel}>{t("Email", "E-mel")}<Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" required className="h-12 text-base normal-case tracking-normal" /></label>
            <label className={fieldLabel}>{t("Phone / WhatsApp", "Telefon / WhatsApp")}<Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="012-345 6789" autoComplete="tel" className="h-12 text-base normal-case tracking-normal" /></label>
            <label className={`${fieldLabel} sm:col-span-2`}>{t("I am enquiring as", "Saya bertanya sebagai")}
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as PartnerType })} className="h-12 border border-input bg-background px-3 text-base normal-case tracking-normal">
                {PARTNER_KEYS.map((k) => <option key={k} value={k}>{name(k)}</option>)}
              </select>
            </label>
            <label className={`${fieldLabel} sm:col-span-2`}>{t("Tell us about the project", "Ceritakan tentang projek")}<Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} rows={5} required placeholder={t("The space, location, number of units and timeline", "Ruang, lokasi, bilangan unit dan tempoh masa")} className="text-base normal-case tracking-normal" /></label>
            <div className="sm:col-span-2">
              <Button type="submit" variant="maqamy" size="lg" disabled={busy}>{busy ? t("Sending…", "Menghantar…") : t("Send enquiry", "Hantar pertanyaan")}</Button>
              <p className="mt-3 text-xs leading-6 text-brand-forest/60">{t("We use your details only to reply to this enquiry.", "Kami menggunakan butiran anda hanya untuk membalas pertanyaan ini.")}</p>
            </div>
          </form>}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
