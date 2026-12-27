import { createFileRoute } from "@tanstack/react-router";

import { SiteFooter, SiteHeader } from "@/components/maqamy/site-chrome";
import { useCart } from "@/lib/use-cart";
import { useLang } from "@/lib/i18n";

export const Route = createFileRoute("/taalim")({
  head: () => ({ meta: [
    { title: "Taalim — MAQAMY" },
    { name: "description", content: "Taalim by MAQAMY: our commitment to nurturing the next generation through knowledge, faith and good character. Coming soon." },
    { property: "og:title", content: "Taalim — MAQAMY" },
    { property: "og:description", content: "Nurturing the next generation through knowledge, faith and good character. Coming soon." },
  ] }),
  component: TaalimPage,
});

/** Taalim (learning) — placeholder until content is ready. */
function TaalimPage() {
  const { itemCount, userEmail, signOut } = useCart();
  const { t } = useLang();
  return (
    <main className="flex min-h-screen flex-col bg-brand-cream text-brand-forest">
      <SiteHeader tone="dark" itemCount={itemCount} userEmail={userEmail} onSignOut={signOut} />
      <section className="flex flex-1 items-center justify-center px-5 py-24 text-center sm:px-8 lg:py-32">
        <div className="maqamy-arrival mx-auto max-w-2xl">
          <p className="type-label text-[11px] font-semibold uppercase tracking-[0.35em] text-brand-gold">Taalim</p>
          <p lang="ar" dir="rtl" className="mt-6 font-display text-5xl leading-none text-brand-gold sm:text-6xl">تعليم</p>
          <h1 className="type-heading mt-8 font-display text-4xl font-light sm:text-5xl">
            <span className="italic">{t("Nurturing the next generation", "Memupuk generasi akan datang")}</span>
          </h1>
          <div className="mx-auto mt-8 flex items-center justify-center gap-4 text-brand-gold" aria-hidden="true">
            <span className="h-px w-14 bg-current opacity-50" />
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1"><rect x="5" y="5" width="14" height="14" /><rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)" /></svg>
            <span className="h-px w-14 bg-current opacity-50" />
          </div>
          <p className="type-body mx-auto mt-8 max-w-xl text-base leading-8 text-brand-forest/75 sm:text-lg">
            {t("We believe the heart is nurtured early. Through Taalim, MAQAMY is committed to helping the next generation grow with knowledge, faith and good character, beginning with stories that bring the values of prayer and presence to life for young readers.", "Kami percaya hati dipupuk sejak kecil. Melalui Taalim, MAQAMY komited membantu generasi akan datang membesar dengan ilmu, iman dan akhlak yang baik, bermula dengan kisah-kisah yang menghidupkan nilai solat dan kehadiran hati untuk pembaca cilik.")}
          </p>
          <p className="mt-10 font-display text-lg italic text-brand-gold">{t("Coming soon, in shā’ Allāh.", "Akan datang, insya-Allah.")}</p>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
