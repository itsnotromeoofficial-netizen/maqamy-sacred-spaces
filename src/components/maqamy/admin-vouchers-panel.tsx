import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addAdminVoucherEmail, deleteAdminVoucher, listAdminVouchers, removeAdminVoucherEmail, saveAdminVoucher,
  type AdminVoucher, type VoucherInput,
} from "@/lib/admin-api";
import { normaliseCode, validCode } from "@/lib/affiliate";
import { collectionDisplayName, formatRM } from "@/lib/maqamy-products";
import { offerText, voucherStatus } from "@/lib/vouchers";

const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);
const label = "text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold";
const field = "grid gap-2 text-xs font-semibold uppercase tracking-[0.15em]";

const blank: VoucherInput = { code: "", offer_type: "percent", offer_value: 10, applies_to: "all", starts_on: null, ends_on: null, max_uses: null, restricted: true, active: true };

/** Owner and Sales Team: promotion vouchers as large cards, each with the account emails allowed to use it. */
export function VouchersPanel({ collections }: { collections: string[] }) {
  const [vouchers, setVouchers] = useState<AdminVoucher[] | null>(null);
  const [editing, setEditing] = useState<VoucherInput | null>(null);
  const refresh = () => listAdminVouchers().then(setVouchers).catch((e) => toast.error(errorText(e, "Vouchers could not be loaded")));
  useEffect(() => { void refresh(); }, []);

  if (!vouchers) return <div className="mx-auto my-16 h-12 w-1 animate-spin-bar bg-brand-gold" />;
  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className={label}>Promotions</p>
        <h2 className="mt-2 font-display text-4xl font-light">Vouchers</h2>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">Only the owner and the Sales Team can see and manage this page. Shoppers can use a voucher only when signed in, at the cart, before checkout. If a voucher has an email list, only those accounts can use it.</p>
      </div>
      {!editing ? <Button variant="gold" onClick={() => setEditing({ ...blank })}><Plus /> New voucher</Button> : null}
    </div>
    {editing ? <VoucherForm value={editing} collections={collections} onCancel={() => setEditing(null)} onSaved={async () => { setEditing(null); await refresh(); }} /> : null}
    <div className="mt-8 space-y-5">
      {vouchers.length === 0 && !editing ? <p className="border border-dashed border-brand-gold/40 py-14 text-center text-sm text-muted-foreground">No vouchers yet. Create one with New voucher.</p> : null}
      {vouchers.map((v) => <VoucherCard key={v.id} voucher={v} onChanged={refresh} onEdit={() => setEditing({
        id: v.id, code: v.code, offer_type: v.offer_type as "percent" | "amount", offer_value: v.offer_value, applies_to: v.applies_to,
        starts_on: v.starts_on, ends_on: v.ends_on, max_uses: v.max_uses, restricted: v.restricted, active: v.active,
      })} />)}
    </div>
  </section>;
}

function VoucherCard({ voucher: v, onChanged, onEdit }: { voucher: AdminVoucher; onChanged: () => Promise<unknown>; onEdit: () => void }) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const status = voucherStatus(v, v.used);
  const statusTone = status === "Live" ? "bg-emerald-800 text-emerald-50" : status === "Scheduled" ? "bg-[#4a3d18] text-[#f0dca4]" : "bg-white/15 text-brand-cream/80";
  const dates = v.starts_on || v.ends_on ? `${v.starts_on ? fmtDate(v.starts_on) : "Now"} – ${v.ends_on ? fmtDate(v.ends_on) : "No end"}` : "Always on";

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try { await fn(); if (done) toast.success(done); await onChanged(); }
    catch (e) { toast.error(errorText(e, "Something went wrong.")); }
    finally { setBusy(false); }
  };
  const setRestricted = (restricted: boolean) => run(() => saveAdminVoucher({ data: { id: v.id, code: v.code, offer_type: v.offer_type as "percent" | "amount", offer_value: v.offer_value, applies_to: v.applies_to, starts_on: v.starts_on, ends_on: v.ends_on, max_uses: v.max_uses, restricted, active: v.active } }));
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = draft.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast.error("Type a full email address, like name@email.com."); return; }
    await run(async () => {
      const r = await addAdminVoucherEmail({ data: { voucher_id: v.id, email } });
      setDraft("");
      if (!r.registered) toast(`${email} has no MAQAMY account yet. They can use ${v.code} after signing up with this email.`);
    });
  };

  return <article className="animate-fade-soft grid overflow-hidden border border-brand-gold/30 bg-card lg:grid-cols-[1fr_1.4fr]">
    <div className="flex flex-col gap-4 bg-brand-forest p-7 text-brand-cream">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-brand-gold-soft">Promotion voucher</span>
        <span className={`px-3 py-1 text-[11px] ${statusTone}`}>{status}</span>
      </div>
      <p className="font-display text-6xl leading-none tracking-[0.12em] text-brand-gold-soft">{v.code}</p>
      <p className="font-display text-3xl">{offerText(v)}</p>
      <dl className="grid grid-cols-3 gap-3 border-t border-dashed border-brand-cream/25 pt-4 text-sm">
        <div><dt className="text-[10px] uppercase tracking-[0.15em] text-brand-cream/60">Runs</dt><dd className="mt-1">{dates}</dd></div>
        <div><dt className="text-[10px] uppercase tracking-[0.15em] text-brand-cream/60">Used</dt><dd className="mt-1">{v.used}{v.max_uses ? ` of ${v.max_uses}` : ""}</dd></div>
        <div><dt className="text-[10px] uppercase tracking-[0.15em] text-brand-cream/60">Applies to</dt><dd className="mt-1">{v.applies_to === "all" ? "All collections" : `${collectionDisplayName(v.applies_to)} only`}</dd></div>
      </dl>
      <div className="mt-auto flex flex-wrap gap-2 pt-2">
        <Button size="sm" variant="cream" onClick={onEdit}><Pencil /> Edit</Button>
        <Button size="sm" variant="ghost" className="text-brand-cream hover:bg-white/10 hover:text-brand-cream" disabled={busy} onClick={() => { if (window.confirm(`Remove ${v.code}? If it is already on orders it is switched off instead.`)) void run(() => deleteAdminVoucher({ data: { id: v.id } }), "Voucher removed."); }}><Trash2 /> Remove</Button>
      </div>
    </div>

    <div className="flex flex-col gap-4 p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-2xl">Who can use it</h3>
        <div role="group" aria-label={`Who can use ${v.code}`} className="inline-flex border border-brand-gold/30 bg-brand-cream p-1">
          <button type="button" aria-pressed={!v.restricted} disabled={busy} onClick={() => void setRestricted(false)} className={`min-h-9 px-3 text-xs ${!v.restricted ? "bg-brand-forest text-brand-cream" : "text-brand-forest/80"}`}>All registered accounts</button>
          <button type="button" aria-pressed={v.restricted} disabled={busy} onClick={() => void setRestricted(true)} className={`min-h-9 px-3 text-xs ${v.restricted ? "bg-brand-forest text-brand-cream" : "text-brand-forest/80"}`}>Only these emails</button>
        </div>
      </div>
      {!v.restricted ? <p className="bg-brand-cream p-4 text-sm leading-6 text-muted-foreground">Any shopper signed in with a MAQAMY account can type <strong className="tracking-[0.08em] text-brand-forest">{v.code}</strong> at the cart. Guests are asked to sign in first.</p> : <>
        <ul className="border border-brand-gold/20">
          {v.emails.length === 0 ? <li className="p-4 text-sm text-muted-foreground">No emails yet. Nobody can use this voucher until you add one.</li> : v.emails.map((e) => <li key={e.email} className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-gold/15 px-4 py-2.5 last:border-0">
            <span className="flex min-w-0 items-center gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-gold/20 text-xs font-semibold">{e.email[0]?.toUpperCase()}</span><span className="break-all text-sm">{e.email}</span></span>
            <span className="flex items-center gap-2">
              <span className={`px-2.5 py-1 text-[11px] ${e.registered ? "bg-emerald-100 text-emerald-900" : "bg-brand-gold/20 text-brand-forest"}`}>{e.registered ? "Registered" : "Not signed up yet"}</span>
              <Button size="sm" variant="ghost" aria-label={`Remove ${e.email}`} disabled={busy} onClick={() => void run(() => removeAdminVoucherEmail({ data: { voucher_id: v.id, email: e.email } }))}><X /> Remove</Button>
            </span>
          </li>)}
        </ul>
        <form onSubmit={(e) => void add(e)} className="flex flex-wrap gap-2">
          <label htmlFor={`add-${v.id}`} className="sr-only">Add an email to {v.code}</label>
          <Input id={`add-${v.id}`} type="email" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type the customer's account email" className="h-11 min-w-56 flex-1" />
          <Button type="submit" variant="maqamy" className="h-11" disabled={busy || !draft.trim()}>Add email</Button>
        </form>
        <p className="text-xs leading-5 text-muted-foreground">Only {v.emails.length} {v.emails.length === 1 ? "account" : "accounts"} can use this voucher. “Registered” means a MAQAMY account already uses that email. Others can use it once they sign up with the same email.</p>
      </>}
    </div>
  </article>;
}

function VoucherForm({ value, collections, onCancel, onSaved }: { value: VoucherInput; collections: string[]; onCancel: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState(value);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validCode(form.code)) { toast.error("Use 3 to 16 letters or numbers for the code."); return; }
    if (form.offer_type === "percent" && (form.offer_value < 1 || form.offer_value > 90)) { toast.error("A percentage must be 1 to 90."); return; }
    setBusy(true);
    try { await saveAdminVoucher({ data: form }); toast.success(form.id ? "Voucher updated." : `Voucher ${form.code} created.`); await onSaved(); }
    catch (err) { toast.error(errorText(err, "Voucher could not be saved.")); }
    finally { setBusy(false); }
  };
  return <form onSubmit={(e) => void save(e)} className="animate-fade-soft mt-8 grid gap-5 border border-brand-gold/30 bg-card p-6 sm:p-7">
    <div className="flex items-center justify-between"><h3 className="font-display text-3xl font-light">{form.id ? `Edit ${value.code}` : "New voucher"}</h3><Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancel</Button></div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className={field}>Code<Input value={form.code} onChange={(e) => setForm({ ...form, code: normaliseCode(e.target.value) })} placeholder="RAYA10" className="uppercase tracking-[0.15em]" /></label>
      <label className={field}>Discount type<select value={form.offer_type} onChange={(e) => setForm({ ...form, offer_type: e.target.value as "percent" | "amount" })} className="h-10 border border-input bg-background px-3 text-sm normal-case tracking-normal"><option value="percent">Percentage off</option><option value="amount">Ringgit off</option></select></label>
      <label className={field}>{form.offer_type === "percent" ? "Percent off" : "Ringgit off"}<Input type="number" min="1" max={form.offer_type === "percent" ? 90 : 100000} value={form.offer_value} onChange={(e) => setForm({ ...form, offer_value: Math.round(Number(e.target.value) || 0) })} /></label>
      <label className={field}>Applies to<select value={form.applies_to} onChange={(e) => setForm({ ...form, applies_to: e.target.value })} className="h-10 border border-input bg-background px-3 text-sm normal-case tracking-normal"><option value="all">All collections</option>{collections.map((c) => <option key={c} value={c}>{collectionDisplayName(c)} only</option>)}</select></label>
      <label className={field}>Starts (optional)<Input type="date" value={form.starts_on ?? ""} onChange={(e) => setForm({ ...form, starts_on: e.target.value || null })} /></label>
      <label className={field}>Ends (optional)<Input type="date" value={form.ends_on ?? ""} onChange={(e) => setForm({ ...form, ends_on: e.target.value || null })} /></label>
      <label className={field}>Use limit (optional)<Input type="number" min="1" value={form.max_uses ?? ""} placeholder="No limit" onChange={(e) => setForm({ ...form, max_uses: e.target.value ? Math.max(1, Math.round(Number(e.target.value))) : null })} /></label>
      <label className={field}>Who can use it<select value={form.restricted ? "list" : "all"} onChange={(e) => setForm({ ...form, restricted: e.target.value === "list" })} className="h-10 border border-input bg-background px-3 text-sm normal-case tracking-normal"><option value="list">Only emails I add</option><option value="all">All registered accounts</option></select></label>
    </div>
    <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="size-4" /> Voucher is switched on</label>
    <p className="text-sm text-muted-foreground">Preview: <strong className="text-brand-forest">{form.code || "CODE"}</strong> gives {form.offer_type === "percent" ? `${form.offer_value}% off` : `${formatRM(form.offer_value)} off`} {form.applies_to === "all" ? "every collection" : collectionDisplayName(form.applies_to)}.{form.restricted ? " Add the allowed emails on the voucher card after saving." : ""}</p>
    <Button type="submit" variant="gold" disabled={busy} className="justify-self-start">{busy ? "Saving…" : form.id ? "Save changes" : "Create voucher"}</Button>
  </form>;
}

function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
