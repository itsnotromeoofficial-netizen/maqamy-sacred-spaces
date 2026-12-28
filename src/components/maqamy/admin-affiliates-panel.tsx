import { Check, Download, Pause, Play, Wallet, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getAffiliateMonthlyReport, listAdminAffiliateCommissions, listAdminAffiliates, payAdminAffiliate, updateAdminAffiliate,
  type AdminAffiliate, type AffiliateCommission, type AffiliatePayout, type AffiliateReport,
 decideAdminAffiliateCode } from "@/lib/admin-api";
import { AFFILIATE_FEE_RM, COMMISSION_LABELS, STATUS_LABELS, csvCell, monthLabel, recentMonths, type AffiliateStatus, type CommissionStatus } from "@/lib/affiliate";
import { formatRM } from "@/lib/maqamy-products";

const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);
const label = "text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold";

const statusTone: Record<AffiliateStatus, string> = {
  applied: "bg-brand-gold/20 text-brand-forest",
  active: "bg-emerald-100 text-emerald-900",
  paused: "bg-muted text-muted-foreground",
  rejected: "bg-red-100 text-red-900",
};
const commissionTone: Record<CommissionStatus, string> = {
  pending: "bg-brand-gold/20 text-brand-forest",
  approved: "bg-emerald-100 text-emerald-900",
  paid: "bg-muted text-brand-forest",
  void: "bg-red-100 text-red-900",
};

function Pill({ text, tone }: { text: string; tone: string }) {
  return <span className={`inline-block whitespace-nowrap px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.15em] ${tone}`}>{text}</span>;
}

/** Owner-only Affiliates tab: approve applicants, manage rates, pay, and the monthly report. */
export function AffiliatesPanel() {
  const [view, setView] = useState<"people" | "report">("people");
  return <div>
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant={view === "people" ? "maqamy" : "cream"} onClick={() => setView("people")}>Affiliates &amp; payouts</Button>
      <Button size="sm" variant={view === "report" ? "maqamy" : "cream"} onClick={() => setView("report")}>Monthly report</Button>
    </div>
    <div className="mt-8">{view === "people" ? <AffiliatePeople /> : <AffiliateMonthly />}</div>
  </div>;
}

function AffiliatePeople() {
  const [affiliates, setAffiliates] = useState<AdminAffiliate[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const refresh = () => listAdminAffiliates().then(setAffiliates).catch((e) => toast.error(errorText(e, "Affiliates could not be loaded")));
  useEffect(() => { void refresh(); }, []);

  const update = async (a: AdminAffiliate, values: Parameters<typeof updateAdminAffiliate>[0]["data"], done: string) => {
    try { await updateAdminAffiliate({ data: values }); toast.success(done); await refresh(); }
    catch (e) { toast.error(errorText(e, `${a.full_name} could not be updated.`)); }
  };

  if (!affiliates) return <div className="mx-auto my-16 h-12 w-1 animate-spin-bar bg-brand-gold" />;
  const applied = affiliates.filter((a) => a.status === "applied");
  const others = affiliates.filter((a) => a.status !== "applied");
  const owed = affiliates.reduce((n, a) => n + a.totals.approved, 0);

  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className={label}>Affiliate partners</p><h2 className="mt-2 font-display text-4xl font-light">{others.filter((a) => a.status === "active").length} active · {applied.length} waiting</h2></div>
      <p className="text-sm text-muted-foreground">Approved and ready to pay: <span className="font-semibold text-brand-forest">{formatRM(owed)}</span></p>
    </div>
    <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">Commission starts as Pending when the customer pays, becomes Approved 14 days after the order is marked Delivered, and is Paid when you record the bank transfer. Declined or deleted orders cancel it.</p>

    {affiliates.some((a) => a.code_request) ? <div className="mt-8">
      <p className={label}>Link name requests</p>
      <div className="mt-3 space-y-3">{affiliates.filter((a) => a.code_request).map((a) => { const r = a.code_request!; return <article key={r.id} className="animate-fade-soft flex flex-wrap items-center justify-between gap-4 border border-brand-gold/40 bg-card p-5">
        <div>
          <h3 className="font-display text-2xl">{a.full_name}</h3>
          <p className="mt-1 text-sm">maqamy.co/r/<s className="text-muted-foreground">{r.old_code}</s> → <strong>maqamy.co/r/{r.new_code}</strong></p>
          <p className="mt-1 text-xs text-muted-foreground">Asked {new Date(r.created_at).toLocaleDateString()} · current name since {new Date(a.code_set_at).toLocaleDateString()}. On approval the old link keeps working for 30 days.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="gold" size="sm" onClick={() => void decideAdminAffiliateCode({ data: { id: r.id, approve: true } }).then(() => { toast.success(`${a.full_name}'s link is now maqamy.co/r/${r.new_code}.`); return refresh(); }).catch((e) => toast.error(errorText(e, "Could not approve.")))}><Check /> Approve</Button>
          <Button variant="ghost" size="sm" onClick={() => void decideAdminAffiliateCode({ data: { id: r.id, approve: false } }).then(() => { toast.success("Request declined."); return refresh(); }).catch((e) => toast.error(errorText(e, "Could not decline.")))}><X /> Decline</Button>
        </div>
      </article>; })}</div>
    </div> : null}

    {applied.length ? <div className="mt-8">
      <p className={label}>New applications</p>
      <div className="mt-3 space-y-3">{applied.map((a) => <article key={a.id} className="animate-fade-soft border border-brand-gold/40 bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl">{a.full_name} <span className="ml-1 align-middle text-sm tracking-[0.15em] text-brand-gold">{a.code}</span></h3>
            <p className="mt-1 text-sm text-muted-foreground">{a.email} · {a.phone}{a.social_handle ? ` · ${a.social_handle}` : ""}</p>
            {a.promotion_plan ? <p className="mt-3 max-w-2xl text-sm leading-6">“{a.promotion_plan}”</p> : null}
            <p className="mt-2 text-xs text-muted-foreground">Applied {new Date(a.created_at).toLocaleDateString()}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="gold" size="sm" onClick={() => void update(a, { id: a.id, status: "active" }, `${a.full_name} approved. Their link now works.`)}><Check /> Approve</Button>
            <Button variant="ghost" size="sm" onClick={() => { if (window.confirm(`Reject ${a.full_name}'s application?`)) void update(a, { id: a.id, status: "rejected" }, "Application rejected."); }}><X /> Reject</Button>
          </div>
        </div>
      </article>)}</div>
    </div> : null}

    <div className="mt-10 space-y-3">
      {others.length === 0 ? <p className="border border-dashed border-brand-gold/40 py-14 text-center text-sm text-muted-foreground">No affiliates yet. Share maqamy.co/affiliate to invite partners.</p> : others.map((a) => <article key={a.id} className="animate-fade-soft border border-brand-gold/25 bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3"><h3 className="font-display text-2xl">{a.full_name}</h3><Pill text={STATUS_LABELS[a.status as AffiliateStatus] ?? a.status} tone={statusTone[a.status as AffiliateStatus] ?? ""} />{(a.status === "active" || a.status === "paused") && "membership_until" in a ? <MembershipPill until={a.membership_until} paidAt={a.fee_paid_at} /> : null}</div>
            <p className="mt-1 text-sm text-muted-foreground">{a.email} · {a.phone} · link maqamy.co/r/{a.code} · code {a.code}</p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{a.totals.orders} orders · {a.introduced ?? 0} introduced · {a.commission_rate}% commission · customers get {a.customer_discount}% off</p>
          </div>
          <dl className="grid grid-cols-3 gap-5 text-right text-sm">
            <div><dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Pending</dt><dd className="mt-1 font-display text-2xl">{formatRM(a.totals.pending)}</dd></div>
            <div><dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Approved</dt><dd className="mt-1 font-display text-2xl">{formatRM(a.totals.approved)}</dd></div>
            <div><dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Paid</dt><dd className="mt-1 font-display text-2xl">{formatRM(a.totals.paid)}</dd></div>
          </dl>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="cream" size="sm" onClick={() => setOpen(open === a.id ? null : a.id)}>{open === a.id ? "Close" : "Orders, payouts & settings"}</Button>
          {a.status === "active" ? <Button variant="ghost" size="sm" onClick={() => void update(a, { id: a.id, status: "paused" }, `${a.full_name} paused. Their link stops working.`)}><Pause /> Pause</Button>
            : <Button variant="ghost" size="sm" onClick={() => void update(a, { id: a.id, status: "active" }, `${a.full_name} is active again.`)}><Play /> Activate</Button>}
        </div>
        {open === a.id ? <AffiliateDetail affiliate={a} onChanged={refresh} /> : null}
      </article>)}
    </div>
  </section>;
}

function AffiliateDetail({ affiliate: a, onChanged }: { affiliate: AdminAffiliate; onChanged: () => Promise<unknown> }) {
  const [data, setData] = useState<{ commissions: AffiliateCommission[]; payouts: AffiliatePayout[] } | null>(null);
  const [rate, setRate] = useState(String(a.commission_rate));
  const [discount, setDiscount] = useState(String(a.customer_discount));
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => listAdminAffiliateCommissions({ data: { id: a.id } }).then(setData).catch((e) => toast.error(errorText(e, "Commissions could not be loaded")));
  useEffect(() => { void load(); }, [a.id]);

  const saveRates = async () => {
    const r = Number(rate); const d = Number(discount);
    if (!(r >= 0 && r <= 50 && d >= 0 && d <= 50)) { toast.error("Use 0 to 50 percent."); return; }
    setBusy(true);
    try { await updateAdminAffiliate({ data: { id: a.id, commission_rate: r, customer_discount: d } }); toast.success("Rates saved. They apply to new orders."); await onChanged(); }
    catch (e) { toast.error(errorText(e, "Rates could not be saved.")); }
    finally { setBusy(false); }
  };
  const pay = async () => {
    if (!window.confirm(`Record ${formatRM(a.totals.approved)} paid to ${a.full_name}?`)) return;
    setBusy(true);
    try { await payAdminAffiliate({ data: { id: a.id, reference } }); toast.success("Payout recorded."); setReference(""); await Promise.all([load(), onChanged()]); }
    catch (e) { toast.error(errorText(e, "Payout could not be recorded.")); }
    finally { setBusy(false); }
  };

  return <div className="animate-fade-soft mt-6 grid gap-8 border-t border-brand-forest/10 pt-6 lg:grid-cols-[1fr_1.6fr]">
    <div className="space-y-6">
      <div>
        <p className={label}>Rates</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="grid gap-2 text-xs font-semibold uppercase tracking-[0.15em]">Commission %<Input type="number" min="0" max="50" step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
          <label className="grid gap-2 text-xs font-semibold uppercase tracking-[0.15em]">Customer discount %<Input type="number" min="0" max="50" step="0.5" value={discount} onChange={(e) => setDiscount(e.target.value)} /></label>
        </div>
        <Button className="mt-3" variant="maqamy" size="sm" disabled={busy} onClick={() => void saveRates()}>Save rates</Button>
      </div>
      <div>
        <p className={label}>Bank details</p>
        <p className="mt-3 text-sm leading-6">{a.bank_name ? <>{a.bank_name}<br />{a.bank_account_name}<br />{a.bank_account_number}</> : <span className="text-muted-foreground">Not added yet. The affiliate adds these on their dashboard.</span>}</p>
      </div>
      <div>
        <p className={label}>Pay approved commission</p>
        <p className="mt-2 text-sm text-muted-foreground">Transfer {formatRM(a.totals.approved)} first, then record it here.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Input className="max-w-xs" placeholder="Bank transfer reference" value={reference} onChange={(e) => setReference(e.target.value)} />
          <Button variant="gold" size="sm" disabled={busy || a.totals.approved <= 0 || !reference.trim()} onClick={() => void pay()}><Wallet /> Mark {formatRM(a.totals.approved)} paid</Button>
        </div>
      </div>
    </div>
    <div>
      <p className={label}>Orders</p>
      {!data ? <div className="mx-auto my-10 h-10 w-1 animate-spin-bar bg-brand-gold" /> : data.commissions.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No referred orders yet.</p> : <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead><tr className="border-b border-brand-gold/30 text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><th scope="col" className="py-2 pr-3 font-semibold">Order</th><th scope="col" className="py-2 pr-3 font-semibold">Date</th><th scope="col" className="py-2 pr-3 font-semibold">Paid</th><th scope="col" className="py-2 pr-3 font-semibold">Commission</th><th scope="col" className="py-2 font-semibold">Status</th></tr></thead>
          <tbody>{data.commissions.map((c) => <tr key={c.id} className="border-b border-brand-forest/10">
            <th scope="row" className="py-2.5 pr-3 font-semibold">{c.order_number}</th>
            <td className="py-2.5 pr-3">{new Date(c.created_at).toLocaleDateString()}</td>
            <td className="py-2.5 pr-3">{formatRM(c.base_amount)}</td>
            <td className="py-2.5 pr-3">{c.status === "void" ? <s>{formatRM(c.amount)}</s> : formatRM(c.amount)}</td>
            <td className="py-2.5"><Pill text={COMMISSION_LABELS[c.status as CommissionStatus] ?? c.status} tone={commissionTone[c.status as CommissionStatus] ?? ""} /></td>
          </tr>)}</tbody>
        </table>
      </div>}
      {data && data.payouts.length ? <>
        <p className={`${label} mt-8`}>Payouts</p>
        <ul className="mt-3 text-sm">{data.payouts.map((p) => <li key={p.id} className="flex justify-between border-b border-brand-forest/10 py-2"><span>{new Date(p.paid_at).toLocaleDateString()} · {p.reference}</span><span className="font-semibold">{formatRM(p.amount)}</span></li>)}</ul>
      </> : null}
    </div>
  </div>;
}

function AffiliateMonthly() {
  const months = useMemo(() => recentMonths(Date.now(), 12), []);
  const [month, setMonth] = useState(months[0]!);
  const [report, setReport] = useState<AffiliateReport | null>(null);
  useEffect(() => {
    setReport(null);
    getAffiliateMonthlyReport({ data: { month } }).then(setReport).catch((e) => toast.error(errorText(e, "The report could not be loaded")));
  }, [month]);

  const exportCsv = () => {
    if (!report) return;
    const head = ["Affiliate", "Code", "Rate %", "Link taps", "Orders", "Sales (RM)", "Commission (RM)", "Cancelled", "Paid out this month (RM)"];
    const lines = [head, ...report.rows.map((r) => [r.full_name, r.code, r.commission_rate, r.taps, r.orders, r.sales, r.commission, r.voided, r.paid_out])]
      .map((row) => row.map((v) => csvCell(v)).join(","));
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: `maqamy-affiliates-${month.slice(0, 7)}.csv` });
    link.click();
    URL.revokeObjectURL(url);
  };

  const t = report?.totals;
  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className={label}>Affiliate sales</p><h2 className="mt-2 font-display text-4xl font-light">{monthLabel(month)}</h2></div>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 border border-brand-gold/30 bg-card px-3 text-sm">
          {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        <Button variant="cream" size="sm" className="h-10" disabled={!report} onClick={exportCsv}><Download /> Export CSV</Button>
      </div>
    </div>
    {!report || !t ? <div className="mx-auto my-16 h-12 w-1 animate-spin-bar bg-brand-gold" /> : <>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile title="Store sales (paid)" value={formatRM(t.store_sales)} note={`${t.store_orders} orders`} />
        <Tile title="Through affiliates" value={formatRM(t.affiliate_sales)} note={`${t.affiliate_orders} orders · ${t.store_sales ? Math.round((t.affiliate_sales / t.store_sales) * 100) : 0}% of sales`} />
        <Tile title="Discounts given" value={formatRM(t.discounts)} note={`${t.taps} link taps`} />
        <Tile dark title="Commission earned" value={formatRM(t.commission)} note={`Paid out this month: ${formatRM(t.paid_out)}`} />
      </div>
      {report.rows.length === 0 ? <p className="mt-8 border border-dashed border-brand-gold/40 py-14 text-center text-sm text-muted-foreground">No affiliate activity this month.</p> : <div className="mt-8 overflow-x-auto border border-brand-gold/25 bg-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead><tr className="border-b border-brand-gold/30 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-semibold">Affiliate</th><th scope="col" className="px-4 py-3 font-semibold">Taps</th><th scope="col" className="px-4 py-3 font-semibold">Orders</th><th scope="col" className="px-4 py-3 font-semibold">Conversion</th><th scope="col" className="px-4 py-3 font-semibold">Sales</th><th scope="col" className="px-4 py-3 font-semibold">Commission</th><th scope="col" className="px-4 py-3 font-semibold">Paid out</th>
          </tr></thead>
          <tbody>{report.rows.map((r) => <tr key={r.id} className="border-b border-brand-forest/10 last:border-0">
            <th scope="row" className="px-4 py-3 font-semibold">{r.full_name} <span className="ml-1 text-xs font-normal tracking-[0.1em] text-brand-gold">{r.code}</span></th>
            <td className="px-4 py-3">{r.taps}</td>
            <td className="px-4 py-3">{r.orders}{r.voided ? <span className="text-muted-foreground"> (+{r.voided} cancelled)</span> : null}</td>
            <td className="px-4 py-3">{r.taps ? `${((r.orders / r.taps) * 100).toFixed(1)}%` : "—"}</td>
            <td className="px-4 py-3">{formatRM(r.sales)}</td>
            <td className="px-4 py-3">{formatRM(r.commission)}</td>
            <td className="px-4 py-3">{formatRM(r.paid_out)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </>}
  </section>;
}

function Tile({ title, value, note, dark }: { title: string; value: string; note: string; dark?: boolean }) {
  return <div className={`border p-5 ${dark ? "border-brand-forest bg-brand-forest text-brand-cream" : "border-brand-gold/25 bg-card"}`}>
    <p className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${dark ? "text-brand-gold-soft" : "text-muted-foreground"}`}>{title}</p>
    <p className="mt-2 font-display text-3xl">{value}</p>
    <p className={`mt-1 text-xs ${dark ? "text-brand-cream/70" : "text-muted-foreground"}`}>{note}</p>
  </div>;
}

/** Joining fee state: unpaid after approval, member until a date, or ended. */
function MembershipPill({ until, paidAt }: { until: string | null; paidAt: string | null }) {
  const date = (v: string) => new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
  if (!until) return <Pill text={`RM${AFFILIATE_FEE_RM} fee not paid`} tone="bg-amber-100 text-amber-900" />;
  if (new Date(until).getTime() <= Date.now()) return <Pill text={`Membership ended ${date(until)}`} tone="bg-red-100 text-red-900" />;
  return <Pill text={`${paidAt ? "Paid · " : ""}member until ${date(until)}`} tone="bg-emerald-100 text-emerald-900" />;
}
