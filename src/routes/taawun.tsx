import { createFileRoute } from "@tanstack/react-router";
import { Mail } from "lucide-react";

import { SiteFooter, SiteHeader } from "@/components/maqamy/site-chrome";
import { Button } from "@/components/ui/button";
import { PARTNER_TYPES } from "@/lib/enquiries";
import { useLang } from "@/lib/i18n";
import { useCart } from "@/lib/use-cart";

const CONTACT_EMAIL = "maqamylivingconcepts@gmail.com";

export const Route = createFileRoute("/taawun")({
  head: () => ({ meta: [
    { title: "Ta’awun — MAQAMY" },
    { name: "description", content: "Ta’awun by MAQAMY: for Designers, Interior Designers & Architects." },
    { property: "og:title", content: "Ta’awun — MAQAMY" },
    { property: "og:description", content: "For Designers, Interior Designers & Architects." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TaawunPage,
});

function TaawunPage() {
  const { itemCount, userEmail, signOut } = useCart();
  const { t } = useLang();
  const subject = t("Ta’awun Enquiry: Designer / Interior Designer / Architect", "Pertanyaan Ta’awun: Pereka / Pereka Dalaman / Arkitek");
  const body = t("Name:\nCompany:\nPhone / WhatsApp:\nProject:\n", "Nama:\nSyarikat:\nTelefon / WhatsApp:\nProjek:\n").replace(/\n/g, "\r\n");
  const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <main className="flex min-h-screen flex-col bg-brand-cream text-brand-forest">
      <SiteHeader tone="dark" itemCount={itemCount} userEmail={userEmail} onSignOut={signOut} />
      <section className="flex flex-1 items-center justify-center px-5 py-20 text-center sm:px-8 lg:py-28">
        <div className="maqamy-arrival mx-auto max-w-2xl">
          <p className="type-label text-[11px] font-semibold uppercase tracking-[0.35em] text-[#7a5d1c]">Ta’awun</p>
          <p className="type-label mt-3 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#8a6a24]">{t("Collaborative Work", "Kerja Kolaboratif")}</p>
          <p lang="ar" dir="rtl" className="mt-6 font-display text-5xl leading-snug text-[#8a6a24] sm:text-6xl">تَعَاوُن</p>
          <h1 className="type-heading mt-8 font-display text-4xl font-light italic sm:text-5xl">{t(PARTNER_TYPES.designer.en, PARTNER_TYPES.designer.ms)}</h1>
          <p className="type-body mx-auto mt-8 max-w-md text-base leading-8 text-brand-forest/75">{t("Connect with us by email to begin a conversation.", "Hubungi kami melalui e-mel untuk memulakan perbualan.")}</p>
          <Button asChild variant="maqamy" size="lg" className="mt-8">
            <a href={mailto}><Mail className="size-4" />{t("Email Enquiry", "Pertanyaan E-mel")}</a>
          </Button>
          <p className="mt-5 break-all text-sm text-brand-forest/75">{CONTACT_EMAIL}</p>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
