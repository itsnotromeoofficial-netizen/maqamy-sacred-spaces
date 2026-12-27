import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, Menu, Package, ShoppingBag, UserRound, X } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { SiteImg } from "@/components/maqamy/site-img";
import { useLang } from "@/lib/i18n";
import { LanguageToggle } from "@/components/maqamy/language-picker";

export function SiteHeader({ itemCount = 0, userEmail, onSignOut, tone = "light" }: {
  itemCount?: number;
  userEmail?: string | null;
  onSignOut?: () => void;
  tone?: "light" | "dark";
}) {
  const [open, setOpen] = useState(false);
  const { t } = useLang();
  const navigate = useNavigate();
  const logoTaps = useRef(0);
  const logoTimer = useRef(0);
  const light = tone === "light";
  const textClass = light ? "text-brand-cream" : "text-brand-forest";
  const borderClass = light ? "border-brand-cream/20" : "border-brand-gold/25";
  const onLogoClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    window.clearTimeout(logoTimer.current);
    logoTaps.current += 1;
    if (logoTaps.current === 3) {
      event.preventDefault();
      logoTaps.current = 0;
      void navigate({ to: "/admin" });
      return;
    }
    logoTimer.current = window.setTimeout(() => { logoTaps.current = 0; }, 900);
  };
  return (
    <header className={`relative z-40 border-b ${borderClass} ${textClass}`}>
      <div className="mx-auto grid h-24 max-w-[1440px] grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 px-5 sm:h-28 sm:px-8 lg:h-32 lg:grid-cols-[1fr_auto_1fr] lg:gap-8 lg:px-12">
        <div className="flex min-w-0 items-center gap-5">
          <Button variant="ghost" size="icon" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((value) => !value)} className={`${textClass} lg:hidden`}>{open ? <X /> : <Menu />}</Button>
          <div className="hidden lg:block"><LanguageToggle /></div>
          {userEmail ? (
            <>
              <Button asChild variant="ghost" size="sm" className={`hidden lg:inline-flex ${textClass}`}><Link to="/orders"><Package /> {t("My orders", "Pesanan saya")}</Link></Button>
              <Button variant="ghost" size="sm" onClick={onSignOut} className={`hidden lg:inline-flex ${textClass}`}><LogOut /> {t("Sign out", "Log keluar")}</Button>
            </>
          ) : (
            <Button asChild variant="ghost" size="sm" className={`hidden lg:inline-flex ${textClass}`}><Link to="/auth" search={{ redirect: "/collections" }}><UserRound /> {t("Account", "Akaun")}</Link></Button>
          )}
        </div>
        <Link to="/" aria-label="MAQAMY introduction" onClick={onLogoClick} className="mx-auto -my-3 block w-full max-w-40 py-3 sm:max-w-52 lg:w-64 lg:max-w-none">
          <SiteImg slot="logo" alt="MAQAMY" className={`h-auto w-full ${light ? "brightness-0 invert" : ""}`} />
        </Link>
        <div className="flex justify-end">
          <Button asChild variant="ghost" className={`h-10 w-10 shrink-0 px-0 lg:w-auto lg:gap-3 lg:px-3 ${textClass}`} aria-label={`Cart with ${itemCount} items`}>
            <Link to="/cart"><ShoppingBag /><span className="type-navigation hidden lg:inline">{t("Cart", "Troli")}{itemCount > 0 ? ` · ${itemCount}` : ""}</span>{itemCount > 0 ? <span className="type-navigation text-[10px] lg:hidden">{itemCount}</span> : null}</Link>
          </Button>
        </div>
      </div>
      <div className={`border-t ${borderClass}`}>
        <nav className="mx-auto hidden h-14 max-w-7xl items-center justify-center gap-12 text-xs font-semibold uppercase lg:flex">
          <Link to="/story" activeProps={{ className: "text-brand-gold-soft" }}>{t("Philosophy", "Falsafah")}</Link>
          <Link to="/collections" activeProps={{ className: "text-brand-gold-soft" }}>{t("Collections", "Koleksi")}</Link>
          <Link to="/taalim" activeProps={{ className: "text-brand-gold-soft" }}>Taalim</Link>
          <Link to="/collaborate" activeProps={{ className: "text-brand-gold-soft" }}>{t("Collaborate", "Kolaborasi")}</Link>
          <Link to="/affiliate" activeProps={{ className: "text-brand-gold-soft" }}>{t("Join Affiliate", "Sertai Affiliate")}</Link>
        </nav>
        <div className="flex h-11 items-center justify-between px-5 sm:px-8 lg:hidden">
          <LanguageToggle />
          {userEmail ? (
            <div className="flex items-center">
              <Button asChild variant="ghost" size="sm" className={textClass}><Link to="/orders"><Package /> {t("My orders", "Pesanan saya")}</Link></Button>
              <Button variant="ghost" size="sm" onClick={onSignOut} className={textClass}><LogOut /> {t("Sign out", "Log keluar")}</Button>
            </div>
          ) : (
            <Button asChild variant="ghost" size="sm" className={textClass}><Link to="/auth" search={{ redirect: "/collections" }}><UserRound /> {t("Account", "Akaun")}</Link></Button>
          )}
        </div>
      </div>
      {open ? (
        <nav className={`border-t ${borderClass} ${light ? "bg-brand-forest" : "bg-brand-cream"} px-5 py-6 lg:hidden`}>
          <div className="flex flex-col text-sm font-semibold [&>a]:py-3">
            <Link to="/story" onClick={() => setOpen(false)}>{t("Philosophy", "Falsafah")}</Link>
            <Link to="/collections" onClick={() => setOpen(false)}>{t("Collections", "Koleksi")}</Link>
            <Link to="/taalim" onClick={() => setOpen(false)}>Taalim</Link>
            <Link to="/collaborate" onClick={() => setOpen(false)}>{t("Collaborate", "Kolaborasi")}</Link>
            <Link to="/affiliate" onClick={() => setOpen(false)}>{t("Join Affiliate", "Sertai Affiliate")}</Link>
            {userEmail ? <Link to="/orders" onClick={() => setOpen(false)}>{t("My orders", "Pesanan saya")}</Link> : null}
          </div>
        </nav>
      ) : null}
    </header>
  );
}

export function SiteFooter() {
  const { t } = useLang();
  return (
    <footer className="bg-brand-ink px-4 py-7 text-brand-cream sm:px-8 sm:py-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="text-center sm:text-left">
          <SiteImg slot="logo" alt="MAQAMY Living Concepts" className="mx-auto w-32 brightness-0 invert sm:mx-0 sm:w-36" />
          <p className="type-footer mt-3 text-[10px] uppercase tracking-[0.12em] text-brand-cream/60">MAQAMY Living Concepts © 2026</p>
        </div>
        <div className="flex flex-nowrap justify-center gap-x-3 whitespace-nowrap text-[11px] text-brand-cream/70 sm:gap-x-6 sm:text-sm [&>a]:-my-3 [&>a]:py-3">
          <Link to="/story">{t("Philosophy", "Falsafah")}</Link><Link to="/collections">{t("Collections", "Koleksi")}</Link><Link to="/taalim">Taalim</Link><Link to="/collaborate">{t("Collaborate", "Kolaborasi")}</Link><Link to="/affiliate">{t("Join Affiliate", "Sertai Affiliate")}</Link><Link to="/cart">{t("Cart", "Troli")}</Link><Link to="/orders">{t("My orders", "Pesanan saya")}</Link><Link to="/privacy">{t("Privacy", "Privasi")}</Link>
        </div>
      </div>
    </footer>
  );
}