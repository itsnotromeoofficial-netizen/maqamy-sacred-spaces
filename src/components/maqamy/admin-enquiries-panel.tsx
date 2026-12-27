import { Mail, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { listAdminEnquiries, updateAdminEnquiry, type AdminEnquiry } from "@/lib/admin-api";
import { PARTNER_TYPES, type PartnerType } from "@/lib/enquiries";

const label = "text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold";
const statusTone: Record<string, string> = { new: "bg-brand-gold text-brand-forest", replied: "bg-emerald-100 text-emerald-900", closed: "bg-secondary text-muted-foreground" };

/** Owner and Sales Team: partner enquiries sent from the Collaborate page. */
export function EnquiriesPanel() {
  const [rows, setRows] = useState<AdminEnquiry[] | null>(null);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const refresh = () => listAdminEnquiries().then(setRows).catch((e) => toast.error(e instanceof Error ? e.message : "Enquiries could not be loaded"));
  useEffect(() => { void refresh(); }, []);
  const setStatus = async (row: AdminEnquiry, status: "new" | "replied" | "closed") => {
    try { await updateAdminEnquiry({ data: { id: row.id, status } }); await refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Enquiry could not be updated."); }
  };
  if (!rows) return <div className="mx-auto my-16 h-12 w-1 animate-spin-bar bg-brand-gold" />;
  const shown = filter === "open" ? rows.filter((r) => r.status !== "closed") : rows;
  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className={label}>Collaborate</p><h2 className="mt-2 font-display text-4xl font-light">{(() => { const n = rows.filter((r) => r.status === "new").length; return `${n} new ${n === 1 ? "enquiry" : "enquiries"}`; })()}</h2></div>
      <div className="flex gap-2">
        <Button size="sm" variant={filter === "open" ? "maqamy" : "cream"} onClick={() => setFilter("open")}>Open</Button>
        <Button size="sm" variant={filter === "all" ? "maqamy" : "cream"} onClick={() => setFilter("all")}>All</Button>
      </div>
    </div>
    <div className="mt-8 space-y-4">
      {shown.length === 0 ? <p className="border border-dashed border-brand-gold/40 py-14 text-center text-sm text-muted-foreground">No enquiries here yet. They arrive from maqamy.co/collaborate.</p> : shown.map((r) => {
        const phone = r.phone.replace(/\D/g, "").replace(/^0/, "60");
        return <article key={r.id} className="animate-fade-soft border border-brand-gold/25 bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-display text-2xl">{r.full_name}</h3>
                <span className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.15em] ${statusTone[r.status] ?? ""}`}>{r.status}</span>
              </div>
              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{PARTNER_TYPES[r.partner_type as PartnerType]?.en ?? r.partner_type}{r.company ? ` · ${r.company}` : ""}</p>
              <p className="mt-1 break-all text-sm text-muted-foreground">{r.email}{r.phone ? ` · ${r.phone}` : ""} · {new Date(r.created_at).toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="cream"><a href={`mailto:${r.email}?subject=${encodeURIComponent("MAQAMY collaboration")}`}><Mail /> Email</a></Button>
              {phone.length >= 9 ? <Button asChild size="sm" variant="cream"><a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a></Button> : null}
            </div>
          </div>
          <p className="mt-4 whitespace-pre-line border-l-2 border-brand-gold/40 pl-4 text-sm leading-7">{r.message}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {r.status !== "replied" ? <Button size="sm" variant="ghost" onClick={() => void setStatus(r, "replied")}>Mark replied</Button> : null}
            {r.status !== "closed" ? <Button size="sm" variant="ghost" onClick={() => void setStatus(r, "closed")}>Close</Button> : <Button size="sm" variant="ghost" onClick={() => void setStatus(r, "new")}>Reopen</Button>}
            {r.handled_by ? <span>Last updated by {r.handled_by}</span> : null}
          </div>
        </article>;
      })}
    </div>
  </section>;
}
