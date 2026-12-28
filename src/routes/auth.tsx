import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Chrome, Loader2 } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { SiteImg } from "@/components/maqamy/site-img";
import { siteUrl } from "@/lib/site";
import { tr, useLang } from "@/lib/i18n";
import { ShopperChallenge } from "@/components/maqamy/shopper-challenge";
import { currentIntroducer } from "@/lib/affiliate";
import { OAUTH_HOST, OAUTH_STATE_KEY, hasOwnOAuthBroker, newState, safeNext } from "@/lib/oauth-handoff";

const registerSchema = () => z.object({
  fullName: z.string().trim().min(2, tr("Enter your full name", "Masukkan nama penuh anda")).max(100, tr("Name is too long", "Nama terlalu panjang")),
  email: z.string().trim().email(tr("Enter a valid email", "Masukkan e-mel yang sah")).max(255, tr("Email is too long", "E-mel terlalu panjang")),
  password: z.string().min(8, tr("Password must be at least 8 characters", "Kata laluan mestilah sekurang-kurangnya 8 aksara")).max(128, tr("Password is too long", "Kata laluan terlalu panjang")),
});

const signInSchema = () => z.object({
  email: z.string().trim().email(tr("Enter a valid email", "Masukkan e-mel yang sah")).max(255, tr("Email is too long", "E-mel terlalu panjang")),
  password: z.string().min(1, tr("Enter your password", "Masukkan kata laluan anda")).max(128, tr("Password is too long", "Kata laluan terlalu panjang")),
});

const resetSchema = () => z.object({
  email: z.string().trim().email(tr("Enter a valid email", "Masukkan e-mel yang sah")).max(255, tr("Email is too long", "E-mel terlalu panjang")),
});

export const Route = createFileRoute("/auth")({
  validateSearch: (search) => ({
    redirect:
      typeof search["redirect"] === "string" && search["redirect"].startsWith("/")
        ? search["redirect"]
        : "/",
  }),
  head: () => ({
    meta: [
      { title: "Customer Account — MAQAMY Living Concepts" },
      {
        name: "description",
        content: "Sign in or register for a MAQAMY customer account to save delivery details and build your prayer-space cart.",
      },
      { property: "og:title", content: "Customer Account — MAQAMY Living Concepts" },
      {
        property: "og:description",
        content: "Create a MAQAMY customer account with your name and email for a smooth premium checkout experience.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const { t } = useLang();
  const [mode, setMode] = useState<"sign-in" | "register">("register");
  const [loading, setLoading] = useState(false);
  const [shopperProof, setShopperProof] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [verify, setVerify] = useState<{ email: string; kind: "signup" | "recovery" } | null>(null);
  const [code, setCode] = useState("");
  const [values, setValues] = useState({
    fullName: "",
    email: "",
    password: "",
  });

  const safeRedirect = useMemo(() => search.redirect || "/", [search.redirect]);
  const [introducer, setIntroducer] = useState<string | null>(null);
  useEffect(() => {
    const ref = currentIntroducer();
    if (!ref) return;
    void supabase.rpc("affiliate_intro", { _code: ref.code }).then(({ data }) => {
      const row = Array.isArray(data) ? data[0] : null;
      if (row?.first_name) setIntroducer(row.first_name);
    });
  }, []);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) void navigate({ to: safeRedirect });
    });
  }, [navigate, safeRedirect]);

  function updateValue(name: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function handleGoogle() {
    setLoading(true);
    setNotice("");
    // maqamy.co (Vercel) has no Lovable /~oauth broker: sign in on the Lovable-hosted app and come back.
    if (!hasOwnOAuthBroker(window.location.hostname)) {
      const state = newState();
      sessionStorage.setItem(OAUTH_STATE_KEY, JSON.stringify({ state, next: safeNext(safeRedirect) }));
      window.location.href = `${OAUTH_HOST}/oauth-handoff?${new URLSearchParams({ state, return: window.location.origin })}`;
      return;
    }
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    setLoading(false);
    if (result.error) {
      toast.error(tr("Google sign-in could not start.", "Log masuk Google tidak dapat dimulakan."));
      return;
    }
    if (result.redirected) return;
    await navigate({ to: safeRedirect });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setNotice("");

    if (mode === "register") {
      if (!shopperProof) { toast.error(t("Complete shopper verification first.", "Lengkapkan pengesahan pembeli dahulu.")); setLoading(false); return; }
      const parsed = registerSchema().safeParse(values);
      if (!parsed.success) {
        toast.error(parsed.error.issues[0]?.message ?? tr("Check your registration details.", "Semak butiran pendaftaran anda."));
        setLoading(false);
        return;
      }

      // Phone and delivery address are collected at checkout, when they are needed.
      const { email, password, fullName } = parsed.data;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: siteUrl("/"),
          data: { full_name: fullName },
        },
      });

      setLoading(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      if (!data.session) {
        setVerify({ email, kind: "signup" });
        setCode("");
        setNotice(tr("We sent an 8-digit verification code to your email. Enter it below.", "Kami telah menghantar kod pengesahan 8 digit ke e-mel anda. Masukkan di bawah."));
        return;
      }
      await navigate({ to: safeRedirect });
      return;
    }

    const parsed = signInSchema().safeParse(values);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? tr("Check your sign-in details.", "Semak butiran log masuk anda."));
      setLoading(false);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await navigate({ to: safeRedirect });
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verify) return;
    const token = code.replace(/\D/g, "");
    if (token.length !== 8) {
      toast.error(tr("Enter the 8-digit code from your email.", "Masukkan kod 8 digit daripada e-mel anda."));
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      email: verify.email,
      token,
      type: verify.kind === "signup" ? "signup" : "recovery",
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (verify.kind === "recovery") {
      await navigate({ to: "/reset-password" });
      return;
    }
    await navigate({ to: safeRedirect });
  }

  async function handleResend() {
    if (!verify) return;
    setLoading(true);
    const { error } =
      verify.kind === "signup"
        ? await supabase.auth.resend({ type: "signup", email: verify.email })
        : await supabase.auth.resetPasswordForEmail(verify.email);
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setNotice(tr("A new code is on its way.", "Kod baharu sedang dihantar."));
  }

  async function handleReset() {
    const parsed = resetSchema().safeParse({ email: values.email });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? tr("Enter your email first.", "Masukkan e-mel anda dahulu."));
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: siteUrl("/reset-password"),
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
      setVerify({ email: parsed.data.email, kind: "recovery" });
      setCode("");
      setNotice(tr("We sent an 8-digit code to your email. Enter it below to continue.", "Kami telah menghantar kod 8 digit ke e-mel anda. Masukkan di bawah untuk meneruskan."));
  }


  return (
    <main className="min-h-screen bg-brand-cream text-brand-forest">
      <div className="grid min-h-screen lg:grid-cols-[0.95fr_1.05fr]">
        <section className="relative hidden overflow-hidden bg-brand-forest lg:block">
          <SiteImg
            slot="auth"
            alt="MAQAMY prayer space interior"
            className="h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-brand-forest/35" />
          <div className="absolute left-10 top-10 w-28">
            <SiteImg slot="logo" alt="MAQAMY Living Concepts" className="w-full brightness-0 invert" />
          </div>
          <div className="absolute bottom-10 left-10 max-w-md text-brand-cream">
            <p className="type-body font-display text-3xl font-light italic leading-tight">{t("A place to return.", "Tempat untuk kembali.")}</p>
            <p className="type-body mt-4 text-sm leading-7 text-brand-cream/80">
              {t("Sign in to preserve your selected prayer-space collection, delivery details, and consultation cart.", "Log masuk untuk menyimpan koleksi ruang solat pilihan anda, butiran penghantaran dan troli anda.")}
            </p>
          </div>
        </section>

        <section className="flex items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-xl">
            <Button asChild variant="cream" size="sm" className="mb-8">
              <Link to="/">
                <ArrowLeft />
                {t("Return to store", "Kembali ke kedai")}
              </Link>
            </Button>

            <div className="border border-brand-gold/30 bg-card p-5 shadow-maqamy sm:p-8">
              <div className="mb-8 flex items-center justify-between gap-4">
                <div>
                  <p className="type-label text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{t("Customer account", "Akaun pelanggan")}</p>
                  <h1 className="type-accountHeading mt-2 font-display text-2xl font-light text-brand-forest sm:text-3xl">
                    {verify ? t("Verify", "Sahkan") : mode === "register" ? t("Register", "Daftar") : t("Sign in", "Log masuk")}
                  </h1>
                </div>
                <SiteImg slot="logo" alt="MAQAMY" className="w-20" />
              </div>

              {verify ? (
                <>
                  {notice ? <p className="type-body mb-5 border border-brand-gold/30 bg-brand-mist p-3 text-sm text-brand-forest">{notice}</p> : null}
                  {introducer && mode === "register" ? <p className="type-body mb-5 flex items-center gap-3 bg-brand-forest p-3 text-sm text-brand-cream"><span aria-hidden="true" className="text-brand-gold-soft">✦</span><span>{t(`You were introduced by ${introducer}. Your new account will note ${introducer} as your introducer.`, `Anda diperkenalkan oleh ${introducer}. Akaun baharu anda akan mencatat ${introducer} sebagai pengenal anda.`)}</span></p> : null}
                  <p className="type-body mb-5 text-sm leading-6 text-muted-foreground">
                    {t("Sent to", "Dihantar ke")} <span className="type-body font-semibold text-brand-forest">{verify.email}</span>
                  </p>
                  <form className="space-y-4" onSubmit={handleVerify}>
                    <Field label={t("8-digit code", "Kod 8 digit")}>
                      <Input
                        value={code}
                        onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={8}
                        className="text-center font-display text-2xl tracking-[0.35em]"
                        required
                      />
                    </Field>
                    <Button type="submit" variant="gold" size="lg" className="w-full" disabled={loading}>
                      {loading ? <Loader2 className="animate-spin" /> : null}
                      {verify.kind === "recovery" ? t("Continue", "Teruskan") : t("Verify account", "Sahkan akaun")}
                    </Button>
                  </form>
                  <div className="mt-4 flex items-center justify-between">
                    <Button type="button" variant="link" className="px-0 text-brand-forest" onClick={handleResend} disabled={loading}>
                      {t("Resend code", "Hantar semula kod")}
                    </Button>
                    <Button
                      type="button"
                      variant="link"
                      className="px-0 text-brand-forest"
                      onClick={() => {
                        setVerify(null);
                        setNotice("");
                      }}
                      disabled={loading}
                    >
                      {t("Use another email", "Guna e-mel lain")}
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-6 grid grid-cols-2 gap-2 rounded-md bg-secondary p-1">
                    <Button type="button" variant={mode === "register" ? "maqamy" : "ghost"} onClick={() => setMode("register")}>{t("Register", "Daftar")}</Button>
                    <Button type="button" variant={mode === "sign-in" ? "maqamy" : "ghost"} onClick={() => setMode("sign-in")}>{t("Sign in", "Log masuk")}</Button>
                  </div>

                  {notice ? <p className="type-body mb-5 border border-brand-gold/30 bg-brand-mist p-3 text-sm text-brand-forest">{notice}</p> : null}

                  <form className="space-y-4" onSubmit={handleSubmit}>
                    {mode === "register" ? (
                      <>
                        <Field label={t("Full name", "Nama penuh")}>
                          <Input value={values.fullName} onChange={(event) => updateValue("fullName", event.target.value)} autoComplete="name" required />
                        </Field>
                      </>
                    ) : null}

                    <Field label={t("Email", "E-mel")}>
                      <Input type="email" value={values.email} onChange={(event) => updateValue("email", event.target.value)} autoComplete="email" required />
                    </Field>

                    <Field label={t("Password", "Kata laluan")}>
                      <Input type="password" value={values.password} onChange={(event) => updateValue("password", event.target.value)} autoComplete={mode === "register" ? "new-password" : "current-password"} required />
                    </Field>

                    {mode === "register" ? <ShopperChallenge purpose="signup" email={values.email} onVerified={setShopperProof} /> : null}
                    <Button type="submit" variant="gold" size="lg" className="w-full" disabled={loading || (mode === "register" && !shopperProof)}>
                      {loading ? <Loader2 className="animate-spin" /> : null}
                      {mode === "register" ? t("Create account", "Cipta akaun") : t("Sign in", "Log masuk")}
                    </Button>
                  </form>

                  <div className="my-6 flex items-center gap-3 text-xs uppercase text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />
                    <span>{t("or", "atau")}</span>
                    <span className="h-px flex-1 bg-border" />
                  </div>

                  <Button type="button" variant="cream" size="lg" className="w-full" onClick={handleGoogle} disabled={loading}>
                    <Chrome />
                    {t("Continue with Google", "Teruskan dengan Google")}
                  </Button>

                  {mode === "sign-in" ? (
                    <Button type="button" variant="link" className="mt-3 px-0 text-brand-forest" onClick={handleReset} disabled={loading}>
                      {t("Forgot password — send me a code", "Lupa kata laluan — hantar kod kepada saya")}
                    </Button>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Label className="type-control block text-sm font-semibold text-brand-forest">
      <span className="mb-2 block">{label}</span>
      {children}
    </Label>
  );
}
