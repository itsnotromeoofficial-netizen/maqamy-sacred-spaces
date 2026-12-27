import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BANNER_TITLE_MAX, joinBannerTitle, splitBannerTitle } from "@/lib/banner-title";
import { Ban, LogOut, Minus, PackageX, PackagePlus, Plus, Save, ShieldCheck, Trash2, Upload, UserPlus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { AffiliatesPanel } from "@/components/maqamy/admin-affiliates-panel";
import { VouchersPanel } from "@/components/maqamy/admin-vouchers-panel";
import { EnquiriesPanel } from "@/components/maqamy/admin-enquiries-panel";
import { TypographyPanel } from "@/components/maqamy/typography-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Tables } from "@/integrations/supabase/types";
import {
  adjustAdminStock, approveOrder, banCustomer, createAdminAccount, deleteAdminAccount, deleteAdminOrder, deleteAdminProduct, deleteCustomer,
  getAdminSession, listAdminAccounts, listAdminCustomers, listAdminInvoices, listAdminOrders, listAdminProducts, listDeliveryTeam, loginAdmin,
  logoutAdmin, saveAdminProduct, searchInvoices, setAdminStock, updateOrderStatus,
  deleteAdminBanner, listAdminBanners, setAdminAvailability, listAdminSiteAssets, saveAdminSiteAsset, resetAdminSiteAsset, saveAdminBanner, uploadAdminBanner, type AdminBanner,
  type AdminAccount, type AdminCustomer, type AdminInvoice, type AdminOrder, type AdminSession, type DeliveryMember,
} from "@/lib/admin-api";
import { brandAssets, collectionDisplayName, formatRM } from "@/lib/maqamy-products";
import { SITE_ASSET_SLOTS, refreshSiteAssets } from "@/lib/site-assets";
import { ORDER_LABELS, ORDER_STATUSES, parseList, type OrderItem, type OrderStatus } from "@/lib/orders";

type Product = Tables<"products">;
type Order = AdminOrder;
type Tab = "typography" | "orders" | "products" | "customers" | "admins" | "invoices" | "affiliates" | "vouchers" | "enquiries" | "banners" | "assets";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [
    { title: "Private Administration — MAQAMY" },
    { name: "description", content: "Private MAQAMY store administration." },
    { property: "og:title", content: "Private Administration — MAQAMY" },
    { property: "og:description", content: "Private MAQAMY store administration." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: AdminPage,
});

const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

function AdminPage() {
  const logoutFn = logoutAdmin;
  const navigate = useNavigate();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("orders");

  const load = () => { setLoadError(null); getAdminSession().then(setSession).catch((e) => setLoadError(errorText(e, "Could not reach the server."))); };
  useEffect(() => { load(); }, []);

  if (loadError) return <main className="flex min-h-screen items-center justify-center bg-brand-forest px-5 text-center text-brand-cream"><div className="animate-fade-soft"><p className="font-display text-3xl font-light">{loadError}</p><Button variant="gold" className="mt-6" onClick={load}>Try again</Button></div></main>;
  if (session === null) return <main className="flex min-h-screen items-center justify-center bg-brand-forest"><div className="h-14 w-1 animate-spin-bar bg-brand-gold" /></main>;
  if (!session.authenticated) return <AdminLogin onSuccess={setSession} />;

  const isDelivery = !session.master && session.team === "Delivery Team";
  const isSales = !session.master && session.team === "Sales Team";
  const tabs: { id: Tab; label: string }[] = [
    ...(session.master || isDelivery || isSales ? [{ id: "orders" as Tab, label: isDelivery ? "My deliveries" : "Orders" }] : []),
    ...(session.master || isSales ? [
      { id: "products" as Tab, label: "Products" },
      { id: "customers" as Tab, label: "Customers" },
      { id: "vouchers" as Tab, label: "Vouchers" },
      { id: "enquiries" as Tab, label: "Enquiries" },
    ] : []),
    ...(session.master ? [{ id: "invoices" as Tab, label: "Invoices" }, { id: "affiliates" as Tab, label: "Affiliates" }, { id: "banners" as Tab, label: "Banners" }, { id: "assets" as Tab, label: "Assets" }, { id: "typography" as Tab, label: "Typography" }, { id: "admins" as Tab, label: "Admin team" }] : []),
  ];

  return <main className="min-h-screen bg-brand-mist text-brand-forest">
    <header className="border-b border-brand-gold/25 bg-brand-forest text-brand-cream">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8">
        <img src={brandAssets.logo} alt="MAQAMY" className="w-24 brightness-0 invert" />
        <div className="flex items-center gap-4">
          <span className="hidden text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold-soft sm:inline">{session.username} · {session.team}</span>
          <Button variant="ghost" size="sm" onClick={async () => { await logoutFn(); await navigate({ to: "/" }); }} className="text-brand-cream"><LogOut /> Sign out</Button>
        </div>
      </div>
    </header>
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">Private administration</p>
      <h1 className="mt-3 font-display text-3xl font-light sm:text-4xl">Store control.</h1>
      <nav className="mt-10 flex gap-1 overflow-x-auto border-b border-brand-gold/30">
        {tabs.map((t) => <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`-mb-px whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold transition-colors duration-300 ${tab === t.id ? "border-brand-forest text-brand-forest" : "border-transparent text-muted-foreground hover:text-brand-forest"}`}>{t.label}</button>)}
      </nav>
      <div key={tab} className="animate-fade-soft py-10">
        {tabs.length === 0 ? <p className="text-sm text-muted-foreground">This team has no store-management permissions.</p> : tab === "typography" && session.master ? <TypographyPanel /> : tab === "orders" ? <OrdersPanel session={session} /> : tab === "products" ? <ProductsPanel /> : tab === "customers" ? <CustomersPanel canManage={session.master} /> : tab === "invoices" ? <InvoicesPanel /> : tab === "vouchers" ? <VouchersTab /> : tab === "enquiries" ? <EnquiriesPanel /> : tab === "affiliates" && session.master ? <AffiliatesPanel /> : tab === "banners" ? <BannersPanel /> : tab === "assets" ? <AssetsPanel /> : <AdminsPanel />}
      </div>
    </div>
  </main>;
}

/* ---------------- Orders ---------------- */

function OrdersPanel({ session }: { session: AdminSession }) {
  const listFn = listAdminOrders;
  const statusFn = updateOrderStatus;
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [couriers, setCouriers] = useState<DeliveryMember[] | null>(null);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [assignTo, setAssignTo] = useState("");
  const refresh = () => listFn().then(setOrders).catch((e) => toast.error(errorText(e, "Orders could not be loaded")));
  useEffect(() => { void refresh(); if (session.master) listDeliveryTeam().then(setCouriers).catch(() => setCouriers([])); }, []);
  const shown = useMemo(() => (orders ?? []).filter((o) => filter === "all" || o.status === filter), [orders, filter]);
  const pending = (orders ?? []).filter((o) => o.status === "pending").length;
  const isDelivery = !session.master && session.team === "Delivery Team";

  const [pendingStatus, setPendingStatus] = useState<{ id: string; status: OrderStatus } | null>(null);
  const setStatus = async (order: Order, status: OrderStatus) => {
    try { await statusFn({ data: { id: order.id, status } }); toast.success(`${order.order_number} · ${ORDER_LABELS[status]}`); await refresh(); }
    catch (e) { toast.error(errorText(e, "Order could not be updated.")); }
  };
  const confirmStatus = async (order: Order) => {
    if (pendingStatus?.id !== order.id) return;
    const status = pendingStatus.status;
    setPendingStatus(null);
    await setStatus(order, status);
  };
  const approve = async (order: Order) => {
    try {
      const r = await approveOrder({ data: { id: order.id, assign_to: assignTo } });
      toast.success(`${order.order_number} approved · assigned to ${r.assigned_to} · invoice ${r.invoice_number}`);
      setAssigning(null); setAssignTo(""); await refresh();
    } catch (e) { toast.error(errorText(e, "Order could not be approved.")); }
  };
  const removeOrder = async (order: Order) => {
    if (!window.confirm(`Delete order ${order.order_number}? Its invoice will be removed too. This cannot be undone.`)) return;
    try { await deleteAdminOrder({ data: { id: order.id } }); toast.success(`${order.order_number} deleted.`); await refresh(); }
    catch (e) { toast.error(errorText(e, "Order could not be deleted.")); }
  };

  if (!orders) return <Loading />;
  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">{isDelivery ? "Assigned to you" : "Incoming orders"}</p><h2 className="mt-2 font-display text-4xl font-light">{isDelivery ? `${orders.length} deliveries` : `${pending} awaiting approval`}</h2></div>
      <select value={filter} onChange={(e) => setFilter(e.target.value as OrderStatus | "all")} className="h-10 border border-brand-gold/30 bg-card px-3 text-sm">
        <option value="all">All orders</option>
        {ORDER_STATUSES.map((s) => <option key={s} value={s}>{ORDER_LABELS[s]}</option>)}
      </select>
    </div>
    {session.master && couriers !== null && couriers.length === 0 && pending > 0 ? (
      <p className="mt-4 border-l-2 border-brand-gold bg-card py-3 pl-4 text-sm">No Delivery Team members yet — add one in the Admin team tab before approving orders.</p>
    ) : null}
    <div className="mt-6 space-y-3">
      {shown.length === 0 ? <Empty text={isDelivery ? "Nothing assigned to you yet." : "No orders here yet."} /> : shown.map((order) => {
        const items = order.items as unknown as OrderItem[];
        return <article key={order.id} className="animate-fade-soft border border-brand-gold/25 bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{order.order_number} · {new Date(order.created_at).toLocaleString()}</p>
              <h3 className="mt-1 font-display text-2xl">{order.customer_name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{order.customer_email} · {order.customer_phone}</p>
              <p className="text-sm text-muted-foreground">{order.customer_address}</p>
              {order.assigned_username ? <p className="mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">Delivery: {order.assigned_username}</p> : null}
              {order.affiliate ? <p className="mt-2 inline-flex flex-wrap items-center gap-x-2 border border-brand-gold/40 bg-brand-gold/10 px-3 py-1.5 text-xs"><span className="font-semibold uppercase tracking-[0.2em] text-brand-gold">Affiliate</span><span className="font-semibold">{order.affiliate.name}</span><span>· {order.affiliate.code}</span><span className="text-muted-foreground">· {order.affiliate.email}</span></p> : order.affiliate_code ? <p className="mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">Affiliate: {order.affiliate_code}</p> : null}
            </div>
            <div className="text-right">
              <StatusPill status={order.status as OrderStatus} />
              <p className={`mt-2 text-[10px] font-semibold uppercase tracking-[0.2em] ${order.payment_status === "paid" ? "text-brand-gold" : "text-muted-foreground"}`}>{order.payment_status === "paid" ? "Paid" : order.payment_status === "failed" ? "Payment failed" : "Not paid"}{order.is_preorder ? " · Pre-order" : ""}</p>
              <p className="mt-3 font-display text-3xl">{formatRM(order.total - (order.discount_amount ?? 0))}</p>
            </div>
          </div>
          <ul className="mt-4 border-t border-brand-forest/10 pt-4 text-sm">
            {items.map((item, i) => <li key={i} className="flex justify-between py-1"><span>{item.quantity} × {item.name ?? `${item.collection} ${item.package}`}</span><span>{formatRM(item.unit_price * item.quantity)}</span></li>)}
            {order.discount_amount > 0 ? <li className="flex justify-between py-1 text-brand-gold"><span>{order.voucher_code ? `Voucher ${order.voucher_code}` : `Affiliate ${order.affiliate_code}`} discount</span><span>− {formatRM(order.discount_amount)}</span></li> : null}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            {order.status === "pending" && session.master ? (
              assigning === order.id ? (
                <div className="animate-fade-soft flex flex-wrap items-center gap-2">
                  <select value={assignTo} onChange={(e) => setAssignTo(e.target.value)} className="h-9 border border-brand-gold/30 bg-card px-2 text-sm">
                    <option value="">Assign to…</option>
                    {(couriers ?? []).map((m) => <option key={m.id} value={m.id}>{m.username}</option>)}
                  </select>
                  <Button variant="maqamy" size="sm" disabled={!assignTo} onClick={() => void approve(order)}>Approve & assign</Button>
                  <Button variant="ghost" size="sm" onClick={() => { setAssigning(null); setAssignTo(""); }}>Cancel</Button>
                </div>
              ) : <>
                <Button variant="maqamy" size="sm" disabled={!couriers || couriers.length === 0} onClick={() => setAssigning(order.id)}>Approve</Button>
                <Button variant="ghost" size="sm" onClick={() => void setStatus(order, "rejected")}>Decline</Button>
              </>
            ) : order.status !== "pending" && order.status !== "rejected" ? (
              pendingStatus?.id === order.id ? (
                <div className="animate-fade-soft flex flex-wrap items-center gap-2">
                  <p className="text-xs text-muted-foreground">Change to {ORDER_LABELS[pendingStatus.status]}?</p>
                  <Button variant="maqamy" size="sm" onClick={() => void confirmStatus(order)}>Confirm to change</Button>
                  <Button variant="ghost" size="sm" onClick={() => setPendingStatus(null)}>Cancel</Button>
                </div>
              ) : (
                <select value={order.status} onChange={(e) => setPendingStatus({ id: order.id, status: e.target.value as OrderStatus })} className="h-8 border border-brand-gold/30 bg-card px-2 text-xs">
                  {(isDelivery ? (["preparing", "shipped", "delivered"] as OrderStatus[]) : ORDER_STATUSES.filter((s) => s !== "pending")).map((s) => <option key={s} value={s}>{ORDER_LABELS[s]}</option>)}
                </select>
              )
            ) : null}
            {session.master && order.status !== "pending" ? (
              <Button variant="ghost" size="sm" onClick={() => void removeOrder(order)}><Trash2 /> Delete</Button>
            ) : null}
          </div>
        </article>;
      })}
    </div>
  </section>;
}

/* ---------------- Invoices ---------------- */

function InvoicesPanel() {
  const [invoices, setInvoices] = useState<AdminInvoice[] | null>(null);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  useEffect(() => { listAdminInvoices().then(setInvoices).catch((e) => toast.error(errorText(e, "Invoices could not be loaded"))); }, []);
  const search = async () => {
    if (query.trim().length < 3) return;
    setSearching(true);
    try { setInvoices(await searchInvoices({ data: { order_number: query.trim() } })); }
    catch (e) { toast.error(errorText(e, "Search failed.")); }
    finally { setSearching(false); }
  };
  const reset = () => { setQuery(""); listAdminInvoices().then(setInvoices).catch(() => {}); };

  if (!invoices) return <Loading />;
  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">Generated invoices</p><h2 className="mt-2 font-display text-4xl font-light">{invoices.length} invoices</h2></div>
      <div className="flex gap-2">
        <Input placeholder="Search by order ID, e.g. MQ-1A2B3C4D" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void search(); }} className="w-64 bg-card" />
        <Button variant="maqamy" size="sm" disabled={searching || query.trim().length < 3} onClick={() => void search()}>Search</Button>
        {query ? <Button variant="ghost" size="sm" onClick={reset}>Clear</Button> : null}
      </div>
    </div>
    <div className="mt-6 space-y-3">
      {invoices.length === 0 ? <Empty text="No invoices found." /> : invoices.map((inv) => {
        const items = inv.items as unknown as OrderItem[];
        return <article key={inv.id} className="animate-fade-soft border border-brand-gold/25 bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{inv.invoice_number} · order {inv.order_number}</p>
              <h3 className="mt-1 font-display text-2xl">{inv.customer_name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{inv.customer_email} · {inv.customer_phone}</p>
              <p className="text-sm text-muted-foreground">{inv.customer_address}</p>
              <p className="mt-1 text-xs text-muted-foreground">Issued {new Date(inv.created_at).toLocaleString()}</p>
            </div>
            <p className="font-display text-3xl">{formatRM(inv.total)}</p>
          </div>
          <ul className="mt-4 border-t border-brand-forest/10 pt-4 text-sm">
            {items.map((item, i) => <li key={i} className="flex justify-between py-1"><span>{item.quantity} × {item.name ?? `${item.collection} ${item.package}`}</span><span>{formatRM(item.unit_price * item.quantity)}</span></li>)}
            {(() => { const off = items.reduce((n, item) => n + item.unit_price * item.quantity, 0) - inv.total; return off > 0 ? <li className="flex justify-between py-1 text-brand-gold"><span>Discount</span><span>− {formatRM(off)}</span></li> : null; })()}
          </ul>
        </article>;
      })}
    </div>
  </section>;
}

function StatusPill({ status }: { status: OrderStatus }) {
  const tone = status === "pending" ? "bg-maqamy-gold text-brand-forest" : status === "rejected" ? "bg-destructive text-destructive-foreground" : "bg-brand-forest text-brand-cream";
  return <span className={`inline-block px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${tone}`}>{ORDER_LABELS[status]}</span>;
}

/* ---------------- Products ---------------- */

type Availability = "available" | "preorder" | "out_of_stock";
const AVAILABILITY: { id: Availability; label: string }[] = [
  { id: "available", label: "Available" }, { id: "preorder", label: "Pre-order" }, { id: "out_of_stock", label: "Out of stock" },
];

type FormState = {
  id?: string; name: string; collection: string; package: string; description: string; price: number; stock: number;
  image_url: string; display_order: number; availability: Availability; specifications: string; features: string; colours: string; varieties: string;
};
const emptyForm: FormState = { name: "", collection: "MAQAMY", package: "", description: "", price: 0, stock: 0, image_url: "", display_order: 100, availability: "available", specifications: "", features: "", colours: "", varieties: "" };

function ProductsPanel() {
  const listFn = listAdminProducts;
  const saveFn = saveAdminProduct;
  const adjustFn = adjustAdminStock;
  const setStockFn = setAdminStock;
  const deleteFn = deleteAdminProduct;
  const [products, setProducts] = useState<Product[] | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busy, setBusy] = useState(false);
  const refresh = () => listFn().then(setProducts).catch((e) => toast.error(errorText(e, "Products could not be loaded")));
  useEffect(() => { void refresh(); }, []);

  const edit = (p: Product) => {
    setForm({ id: p.id, name: p.name, collection: p.collection, package: p.package, description: p.description, price: p.price, stock: p.stock, image_url: p.image_url ?? "", display_order: p.display_order, availability: p.availability as Availability, specifications: p.specifications.join("\n"), features: p.features.join("\n"), colours: p.colours.join(", "), varieties: p.varieties.join(", ") });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const save = async () => {
    setBusy(true);
    try {
      await saveFn({ data: {
        id: form.id, name: form.name, collection: form.collection || "MAQAMY", package: form.package || form.name,
        description: form.description, price: form.price, stock: form.stock, image_url: form.image_url, display_order: form.display_order, availability: form.availability,
        specifications: form.specifications.split("\n").map((s) => s.trim()).filter(Boolean),
        features: form.features.split("\n").map((s) => s.trim()).filter(Boolean),
        colours: parseList(form.colours), varieties: parseList(form.varieties),
      } });
      toast.success(form.id ? "Product updated." : "Product added.");
      setForm(emptyForm); await refresh();
    } catch (e) { toast.error(errorText(e, "Product could not be saved.")); }
    finally { setBusy(false); }
  };
  const run = async (fn: () => Promise<unknown>, msg?: string) => { try { await fn(); if (msg) toast.success(msg); await refresh(); } catch (e) { toast.error(errorText(e, "Something went wrong.")); } };

  return <div className="grid gap-10 lg:grid-cols-[0.9fr_1.4fr]">
    <section className="self-start border border-brand-gold/25 bg-card p-6 lg:sticky lg:top-6">
      <div className="flex items-center justify-between"><h2 className="font-display text-3xl font-light">{form.id ? "Edit product" : "Add product"}</h2>{form.id ? <Button variant="ghost" size="sm" onClick={() => setForm(emptyForm)}>Cancel</Button> : null}</div>
      <div className="mt-6 grid gap-4">
        <Field label="Product name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Description"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (RM)"><Input type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></Field>
          <Field label="Stock"><Input type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></Field>
        </div>
        <Field label="Availability"><select className="h-10 w-full border border-input bg-background px-3 text-sm" value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value as Availability })}>{AVAILABILITY.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></Field>
        <Field label="Features — one per line"><Textarea className="min-h-24" value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} /></Field>
        <Field label="Specifications — one per line"><Textarea className="min-h-24" value={form.specifications} onChange={(e) => setForm({ ...form, specifications: e.target.value })} /></Field>
        <Field label="Colours — separate with commas"><Input placeholder="Sage, Ivory, Walnut" value={form.colours} onChange={(e) => setForm({ ...form, colours: e.target.value })} /></Field>
        <Field label="Available varieties — separate with commas"><Input placeholder="Small, Large" value={form.varieties} onChange={(e) => setForm({ ...form, varieties: e.target.value })} /></Field>
        <Field label="Product image link"><Input type="url" placeholder="https://…" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} /></Field>
        {form.image_url ? <img src={form.image_url} alt="Preview" className="max-h-48 w-full bg-brand-mist object-contain" /> : null}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Collection"><Input value={form.collection} onChange={(e) => setForm({ ...form, collection: e.target.value })} /></Field>
          <Field label="Edition (optional)"><Input placeholder="Same as name" value={form.package} onChange={(e) => setForm({ ...form, package: e.target.value })} /></Field>
        </div>
        <Button variant="gold" size="lg" disabled={busy || form.name.trim().length < 2} onClick={() => void save()}>{form.id ? <Save /> : <PackagePlus />}{busy ? "Saving…" : form.id ? "Save changes" : "Add product"}</Button>
      </div>
    </section>
    <section>
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">Live inventory</p>
      <h2 className="mt-2 font-display text-4xl font-light">{products?.length ?? 0} products</h2>
      {!products ? <Loading /> : <div className="mt-6 space-y-3">{products.map((p) => <article key={p.id} className="animate-fade-soft grid gap-5 border border-brand-gold/25 bg-card p-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="flex h-20 w-20 items-center justify-center bg-brand-mist">{p.image_url ? <img src={p.image_url} alt={p.name} className="h-full w-full object-contain" /> : <span className="font-display text-xl text-brand-forest/30">{p.name.slice(0, 1)}</span>}</div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{collectionDisplayName(p.collection)}{collectionDisplayName(p.collection) !== p.collection ? ` (${p.collection})` : ""} · {p.package}</p>
              <h3 className="mt-1 font-display text-2xl">{p.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{formatRM(p.price)}{p.colours.length ? ` · ${p.colours.join(", ")}` : ""}{p.varieties.length ? ` · ${p.varieties.join(", ")}` : ""}</p>
            </div>
            <span className={`px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${p.availability === "out_of_stock" ? "bg-destructive text-destructive-foreground" : p.availability === "preorder" ? "bg-brand-gold text-brand-forest" : "bg-brand-forest text-brand-cream"}`}>{AVAILABILITY.find((a) => a.id === p.availability)?.label ?? "Available"}</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="flex h-10 items-center border border-brand-gold/30">
              <Button variant="ghost" size="icon" aria-label={`Reduce ${p.name} stock`} onClick={() => void run(() => adjustFn({ data: { id: p.id, change: -1 } }))} disabled={p.stock === 0}><Minus /></Button>
              <span className="min-w-12 text-center text-sm font-semibold">{p.stock}</span>
              <Button variant="ghost" size="icon" aria-label={`Increase ${p.name} stock`} onClick={() => void run(() => adjustFn({ data: { id: p.id, change: 1 } }))}><Plus /></Button>
            </div>
            <select aria-label={`${p.name} availability`} className="h-9 border border-brand-gold/30 bg-background px-2 text-sm" value={p.availability} onChange={(e) => { const availability = e.target.value as Availability; void run(() => setAdminAvailability({ data: { id: p.id, availability } }), `${p.name} · ${AVAILABILITY.find((a) => a.id === availability)?.label}`); }}>{AVAILABILITY.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select>
            <Button variant="cream" size="sm" disabled={p.stock === 0} onClick={() => void run(() => setStockFn({ data: { id: p.id, stock: 0 } }), `${p.name} stock set to 0.`)}><PackageX /> Stock 0</Button>
            <Button variant="cream" size="sm" onClick={() => edit(p)}>Edit</Button>
            <Button variant="ghost" size="icon" aria-label={`Delete ${p.name}`} onClick={() => { if (window.confirm(`Delete ${p.name}? This cannot be undone.`)) void run(() => deleteFn({ data: { id: p.id } }), "Product deleted."); }}><Trash2 /></Button>
          </div>
        </div>
      </article>)}</div>}
    </section>
  </div>;
}

/* ---------------- Customers ---------------- */

type Customer = AdminCustomer;

function CustomersPanel({ canManage }: { canManage: boolean }) {
  const listFn = listAdminCustomers;
  const banFn = banCustomer;
  const deleteFn = deleteCustomer;
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [query, setQuery] = useState("");
  const refresh = () => listFn().then(setCustomers).catch((e) => toast.error(errorText(e, "Customers could not be loaded")));
  useEffect(() => { void refresh(); }, []);
  const run = async (fn: () => Promise<unknown>, msg: string) => { try { await fn(); toast.success(msg); await refresh(); } catch (e) { toast.error(errorText(e, "Something went wrong.")); } };
  const shown = (customers ?? []).filter((c) => `${c.full_name} ${c.email} ${c.phone} ${c.address}`.toLowerCase().includes(query.toLowerCase()));

  if (!customers) return <Loading />;
  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">Registered customers</p><h2 className="mt-2 font-display text-4xl font-light">{customers.length} people</h2></div>
      <Input placeholder="Search name, email, phone, address" value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-xs bg-card" />
    </div>
    <div className="mt-6 space-y-3">
      {shown.length === 0 ? <Empty text="No customers found." /> : shown.map((c) => {
        const permanent = c.banned_until && new Date(c.banned_until).getFullYear() > 2100;
        return <article key={c.id} className="animate-fade-soft grid gap-4 border border-brand-gold/25 bg-card p-5 md:grid-cols-[1fr_auto] md:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-display text-2xl">{c.full_name}</h3>
              {c.banned_until ? <span className="bg-destructive px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-destructive-foreground">{permanent ? "Banned permanently" : `Banned until ${new Date(c.banned_until).toLocaleDateString()}`}</span> : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{c.email} · {c.phone}</p>
            <p className="text-sm text-muted-foreground">{c.address}</p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-brand-gold">{c.orders} orders · joined {new Date(c.created_at).toLocaleDateString()}</p>
            <p className="mt-2 inline-block bg-brand-gold/15 px-2.5 py-1 text-xs">{c.introducer ? <>Introduced by <strong>{c.introducer.name}</strong> · {c.introducer.code}</> : <span className="text-muted-foreground">No introducer</span>}</p>
          </div>
          {canManage ? <div className="flex flex-wrap gap-2">
            {c.banned_until ? <Button variant="cream" size="sm" onClick={() => void run(() => banFn({ data: { id: c.id, duration: "none" } }), `${c.full_name} unbanned.`)}>Unban</Button> : <>
              <Button variant="cream" size="sm" onClick={() => void run(() => banFn({ data: { id: c.id, duration: "30d" } }), `${c.full_name} banned for 30 days.`)}><Ban /> 30 days</Button>
              <Button variant="cream" size="sm" onClick={() => { if (window.confirm(`Ban ${c.full_name} permanently?`)) void run(() => banFn({ data: { id: c.id, duration: "permanent" } }), `${c.full_name} banned permanently.`); }}><Ban /> Permanent</Button>
            </>}
            <Button variant="ghost" size="sm" onClick={() => { if (window.confirm(`Delete ${c.full_name} and all their data? This cannot be undone.`)) void run(() => deleteFn({ data: { id: c.id } }), "Customer deleted."); }}><Trash2 /> Delete</Button>
          </div> : null}
        </article>;
      })}
    </div>
  </section>;
}

/* ---------------- Admin accounts ---------------- */

function AdminsPanel() {
  const listFn = listAdminAccounts;
  const createFn = createAdminAccount;
  const deleteFn = deleteAdminAccount;
  const [admins, setAdmins] = useState<AdminAccount[] | null>(null);
  const [form, setForm] = useState({ team: "", username: "", password: "" });
  const [busy, setBusy] = useState(false);
  const refresh = () => listFn().then(setAdmins).catch((e) => toast.error(errorText(e, "Admins could not be loaded")));
  useEffect(() => { void refresh(); }, []);

  const create = async () => {
    setBusy(true);
    try { await createFn({ data: form }); toast.success(`${form.username} can now sign in.`); setForm({ team: form.team, username: "", password: "" }); await refresh(); }
    catch (e) { toast.error(errorText(e, "Admin could not be created.")); }
    finally { setBusy(false); }
  };
  const teams = [...new Set((admins ?? []).map((a) => a.team))];

  return <div className="grid gap-10 lg:grid-cols-[0.8fr_1.4fr]">
    <section className="self-start border border-brand-gold/25 bg-card p-6">
      <h2 className="font-display text-3xl font-light">New admin</h2>
      <div className="mt-6 grid gap-4">
        <div className="grid gap-2 text-xs font-semibold uppercase tracking-[0.15em]">
          <span>Team / department</span>
          <div className="flex flex-wrap gap-2">
            {["Delivery Team", "Sales Team", "Tech Team"].map((t) => (
              <Button key={t} type="button" size="sm" variant={form.team === t ? "maqamy" : "cream"} onClick={() => setForm({ ...form, team: t })}>{t}</Button>
            ))}
            <Button type="button" size="sm" variant={form.team && !["Delivery Team", "Sales Team", "Tech Team"].includes(form.team) ? "maqamy" : "cream"} onClick={() => setForm({ ...form, team: "" })}>Custom</Button>
          </div>
          {(!["Delivery Team", "Sales Team", "Tech Team"].includes(form.team)) ? (
            <Input placeholder="Custom team name" value={form.team} onChange={(e) => setForm({ ...form, team: e.target.value })} />
          ) : null}
        </div>
        <Field label="Username"><Input autoComplete="off" placeholder="alex1" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>
        <Field label="Password"><Input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <Button variant="gold" size="lg" disabled={busy || !form.team || !form.username || form.password.length < 8} onClick={() => void create()}><UserPlus />{busy ? "Creating…" : "Create admin"}</Button>
        <p className="text-xs leading-6 text-muted-foreground">Passwords need at least 8 characters. Only you, the owner, can see this tab.</p>
      </div>
    </section>
    <section>
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">Admin team</p>
      <h2 className="mt-2 font-display text-4xl font-light">{admins?.length ?? 0} accounts</h2>
      {!admins ? <Loading /> : admins.length === 0 ? <div className="mt-6"><Empty text="No extra admins yet." /></div> : <div className="mt-6 space-y-8">{teams.map((team) => <div key={team}>
        <p className="border-b border-brand-gold/30 pb-2 text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">{team}</p>
        {admins.filter((a) => a.team === team).map((a) => <div key={a.id} className="animate-fade-soft flex items-center justify-between border-b border-brand-forest/10 py-3">
          <div><p className="font-semibold">{a.username}</p><p className="text-xs text-muted-foreground">Added {new Date(a.created_at).toLocaleDateString()}</p></div>
          <Button variant="ghost" size="icon" aria-label={`Remove ${a.username}`} onClick={() => { if (window.confirm(`Remove ${a.username}?`)) void deleteFn({ data: { id: a.id } }).then(() => { toast.success("Admin removed."); return refresh(); }); }}><Trash2 /></Button>
        </div>)}
      </div>)}</div>}
    </section>
  </div>;
}

/* ---------------- Shared ---------------- */

function Loading() { return <div className="mx-auto my-16 h-12 w-1 animate-spin-bar bg-brand-gold" />; }
function Empty({ text }: { text: string }) { return <p className="border border-dashed border-brand-gold/40 py-14 text-center text-sm text-muted-foreground">{text}</p>; }

function AdminLogin({ onSuccess }: { onSuccess: (s: AdminSession) => void }) {
  const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [website, setWebsite] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  return <main className="flex min-h-screen items-center justify-center bg-brand-forest px-5 text-brand-cream">
    <section className="animate-fade-soft w-full max-w-md border border-brand-gold/35 bg-brand-ink/40 p-7 shadow-maqamy sm:p-10">
      <img src={brandAssets.logo} alt="MAQAMY" className="w-28 brightness-0 invert" />
      <div className="mt-12 flex items-center gap-3 text-brand-gold-soft"><ShieldCheck className="size-5" /><p className="text-xs font-semibold uppercase tracking-[0.3em]">Private administration</p></div>
      <h1 className="mt-4 font-display text-3xl font-light">Welcome back.</h1>
      <form className="mt-8 space-y-5" onSubmit={async (event) => { event.preventDefault(); setBusy(true); setError(null); try { onSuccess(await loginAdmin({ data: { username, password, website } })); } catch (e) { setError(errorText(e, "Those details were not recognised.")); } finally { setBusy(false); } }}>
        <div hidden aria-hidden="true"><label>Website<input name="website" autoComplete="off" tabIndex={-1} value={website} onChange={(e) => setWebsite(e.target.value)} /></label></div>
        <Field label="Username"><Input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className="border-brand-cream/25 bg-transparent text-brand-cream" /></Field>
        <Field label="Password"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="border-brand-cream/25 bg-transparent text-brand-cream" /></Field>
        {error ? <p className="animate-fade-soft text-sm text-brand-gold-soft">{error}</p> : null}
        <Button variant="gold" size="lg" className="w-full" disabled={busy || !username || !password}>{busy ? "Checking…" : "Enter"}</Button>
      </form>
    </section>
  </main>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="grid gap-2 text-xs font-semibold uppercase tracking-[0.15em]"><span>{label}</span>{children}</label>; }

/* ---------------- Site images ---------------- */

function AssetsPanel() {
  const [rows, setRows] = useState<Record<string, string> | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = () => listAdminSiteAssets().then((r) => setRows(Object.fromEntries(r.map((x) => [x.key, x.url])))).catch((e) => toast.error(errorText(e, "Site images could not be loaded")));
  useEffect(() => { void refresh(); }, []);
  const save = async (key: string, url: string) => {
    setBusy(key);
    try { await saveAdminSiteAsset({ data: { key, url } }); toast.success("Image replaced."); setDrafts((d) => ({ ...d, [key]: "" })); await refresh(); await refreshSiteAssets(); }
    catch (e) { toast.error(errorText(e, "Image could not be saved.")); } finally { setBusy(null); }
  };
  const upload = async (key: string, file: File) => {
    if (!file.type.startsWith("image/")) { toast.error("Choose an image file."); return; }
    setBusy(key);
    try {
      const base64 = await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(",")[1] ?? ""); r.onerror = reject; r.readAsDataURL(file); });
      const { url } = await uploadAdminBanner({ data: { kind: "image", filename: file.name, content_type: file.type, base64 } });
      setBusy(null); await save(key, url);
    } catch (e) { toast.error(errorText(e, "Upload failed.")); setBusy(null); }
  };
  const reset = async (key: string) => {
    if (!window.confirm("Restore the original image?")) return;
    try { await resetAdminSiteAsset({ data: { key } }); toast.success("Original image restored."); await refresh(); await refreshSiteAssets(); }
    catch (e) { toast.error(errorText(e, "Image could not be reset.")); }
  };
  if (!rows) return <Loading />;
  return <div>
    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">Website images</p>
    <h2 className="mt-2 font-display text-4xl font-light">Assets</h2>
    <p className="mt-2 text-sm text-muted-foreground">Replace any image on the website by pasting a direct image link or uploading a file. Product images for products you added are set in the Products tab.</p>
    <div className="mt-8 grid gap-4 md:grid-cols-2">{SITE_ASSET_SLOTS.map((slot) => {
      const current = rows[slot.key] || slot.fallback;
      const draft = drafts[slot.key] ?? "";
      return <article key={slot.key} className="animate-fade-soft border border-brand-gold/25 bg-card p-5">
        <div className="flex aspect-video items-center justify-center bg-brand-mist"><img src={current} alt={slot.label} className="h-full w-full object-contain" /></div>
        <div className="mt-4 flex items-center justify-between gap-2"><h3 className="font-display text-xl">{slot.label}</h3>{rows[slot.key] ? <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-gold">Replaced</span> : null}</div>
        <div className="mt-3 flex gap-2">
          <Input type="url" placeholder="https://… direct image link" value={draft} onChange={(e) => setDrafts((d) => ({ ...d, [slot.key]: e.target.value }))} />
          <Button variant="gold" size="sm" className="h-10" disabled={busy === slot.key || !/^https:\/\//.test(draft)} onClick={() => void save(slot.key, draft.trim())}>Save</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild variant="cream" size="sm" disabled={busy === slot.key}><label className="cursor-pointer">{busy === slot.key ? "Working…" : "Upload Here"}<input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(slot.key, f); }} /></label></Button>
          {rows[slot.key] ? <Button variant="ghost" size="sm" onClick={() => void reset(slot.key)}>Restore original</Button> : null}
        </div>
      </article>;
    })}</div>
  </div>;
}

/* ---------------- Banners ---------------- */

function BannersPanel() {
  const [banners, setBanners] = useState<AdminBanner[] | null>(null);
  const [editing, setEditing] = useState<AdminBanner | null>(null);
  const [adding, setAdding] = useState(false);
  const refresh = () => listAdminBanners().then(setBanners).catch((e) => toast.error(errorText(e, "Banners could not be loaded")));
  useEffect(() => { void refresh(); }, []);

  const remove = async (banner: AdminBanner) => {
    try { await deleteAdminBanner({ data: { id: banner.id } }); toast.success("Banner deleted"); await refresh(); }
    catch (e) { toast.error(errorText(e, "Banner could not be deleted.")); }
  };

  if (!banners) return <Loading />;
  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">Home page carousel</p><h2 className="mt-2 font-display text-4xl font-light">{banners.length} banner{banners.length === 1 ? "" : "s"}</h2></div>
      <Button variant="maqamy" onClick={() => { setAdding(true); setEditing(null); }}><Plus /> Add banner</Button>
    </div>
    <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">Videos play automatically and slide away when they finish; pictures show for 5 seconds. The slides loop at the top of the home page.</p>

    {adding || editing ? <BannerForm banner={editing} nextOrder={banners.length} onDone={async () => { setAdding(false); setEditing(null); await refresh(); }} onCancel={() => { setAdding(false); setEditing(null); }} /> : null}

    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {banners.map((banner) => (
        <article key={banner.id} className="border border-brand-gold/25 bg-card">
          <div className="aspect-video bg-brand-ink">
            {banner.kind === "video" ? <video src={banner.url} className="h-full w-full object-cover" muted playsInline /> : <img src={banner.url} alt={splitBannerTitle(banner.title).title} className="h-full w-full object-cover" />}
          </div>
          <div className="p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-brand-gold">{banner.kind} · order {banner.display_order}{banner.active ? "" : " · hidden"}</p>
            <p className="mt-1 truncate text-sm font-semibold">{splitBannerTitle(banner.title).title || "Untitled"}</p>{splitBannerTitle(banner.title).subtitle ? <p className="truncate text-xs uppercase tracking-[0.12em] text-brand-gold">{splitBannerTitle(banner.title).subtitle}</p> : null}
            <div className="mt-4 flex gap-2">
              <Button variant="outline" size="sm" onClick={() => { setEditing(banner); setAdding(false); }}>Edit</Button>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void remove(banner)}><Trash2 /></Button>
            </div>
          </div>
        </article>
      ))}
    </div>
    {!banners.length ? <Empty text="No banners yet — add a video or picture to feature at the top of the site." /> : null}
  </section>;
}

function BannerForm({ banner, nextOrder, onDone, onCancel }: { banner: AdminBanner | null; nextOrder: number; onDone: () => void; onCancel: () => void }) {
  const [kind, setKind] = useState<"image" | "video">(banner?.kind === "video" ? "video" : "image");
  const [url, setUrl] = useState(banner?.url ?? "");
  const [title, setTitle] = useState(() => splitBannerTitle(banner?.title).title);
  const [subtitle, setSubtitle] = useState(() => splitBannerTitle(banner?.title).subtitle);
  const [order, setOrder] = useState(banner?.display_order ?? nextOrder);
  const [active, setActive] = useState(banner?.active ?? true);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    const detectedKind = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
    if (!detectedKind) { toast.error("Choose an image or video file."); return; }
    setKind(detectedKind);
    setBusy(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = () => reject(new Error("Could not read the file."));
        reader.readAsDataURL(file);
      });
      const r = await uploadAdminBanner({ data: { kind: detectedKind, filename: file.name, content_type: file.type, base64 } });
      setUrl(r.url);
      toast.success("Uploaded");
    } catch (e) { toast.error(errorText(e, "Upload failed.")); }
    finally { setBusy(false); }
  };

  const save = async () => {
    if (!url) { toast.error("Add a link or upload a file first."); return; }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("Invalid protocol");
    } catch { toast.error("Enter a valid direct image or video URL."); return; }
    setBusy(true);
    try {
      await saveAdminBanner({ data: { ...(banner ? { id: banner.id } : {}), kind, url, title: joinBannerTitle(title, subtitle), display_order: order, active } });
      toast.success("Banner saved");
      onDone();
    } catch (e) { toast.error(errorText(e, "Banner could not be saved.")); setBusy(false); }
  };

  return <div className="animate-fade-soft mt-8 border border-brand-gold/30 bg-card p-6">
    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-gold">{banner ? "Edit banner" : "New banner"}</p>
    <div className="mt-5 grid gap-5 sm:grid-cols-2">
      <Field label="Type">
        <div className="flex gap-2">
          {(["image", "video"] as const).map((k) => <Button key={k} type="button" variant={kind === k ? "maqamy" : "outline"} size="sm" onClick={() => setKind(k)}>{k === "image" ? "Picture" : "Video"}</Button>)}
        </div>
      </Field>
      <div className="grid gap-5">
        <Field label="Title (optional)"><Input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="White, e.g. Syafi Naira" /></Field>
        <Field label="Subtitle (optional)"><Input value={subtitle} maxLength={BANNER_TITLE_MAX - 63} onChange={(e) => setSubtitle(e.target.value)} placeholder="Gold, e.g. MAQAMY™ · Virtual Brand Ambassador" /></Field>
      </div>
      <BannerMediaInput url={url} kind={kind} busy={busy} onUrl={setUrl} onKind={setKind} onUpload={upload} />
      <Field label="Slide order"><Input type="number" value={order} onChange={(e) => setOrder(Number(e.target.value) || 0)} /></Field>
      <Field label="Visibility">
        <div className="flex gap-2">
          <Button type="button" variant={active ? "maqamy" : "outline"} size="sm" onClick={() => setActive(true)}>Showing</Button>
          <Button type="button" variant={!active ? "maqamy" : "outline"} size="sm" onClick={() => setActive(false)}>Hidden</Button>
        </div>
      </Field>
    </div>
    <div className="mt-6 flex gap-2">
      <Button variant="maqamy" disabled={busy} onClick={() => void save()}><Save /> {busy ? "Working…" : "Save banner"}</Button>
      <Button variant="ghost" onClick={onCancel}>Cancel</Button>
    </div>
  </div>;
}

function BannerMediaInput({ url, kind, busy, onUrl, onKind, onUpload }: {
  url: string; kind: "image" | "video"; busy: boolean;
  onUrl: (url: string) => void; onKind: (kind: "image" | "video") => void; onUpload: (file: File) => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [detected, setDetected] = useState<"image" | "video" | null>(null);
  useEffect(() => {
    setDetected(null);
    let parsed: URL;
    try { parsed = new URL(url); } catch { return; }
    if (!["http:", "https:"].includes(parsed.protocol)) return;
    const image = new Image();
    const video = document.createElement("video");
    let disposed = false;
    const finish = (value: "image" | "video") => {
      if (disposed) return;
      disposed = true;
      setDetected(value);
      onKind(value);
    };
    const timer = window.setTimeout(() => {
      image.onload = () => finish("image");
      video.onloadedmetadata = () => finish("video");
      video.preload = "metadata";
      video.muted = true;
      image.src = url;
      video.src = url;
    }, 350);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      image.onload = null;
      image.src = "";
      video.onloadedmetadata = null;
      video.removeAttribute("src");
      video.load();
    };
  }, [url, onKind]);

  return <div className="space-y-3 sm:col-span-2">
    <label htmlFor="banner-media-url" className="block text-xs font-semibold uppercase tracking-[0.15em]">Image or video URL</label>
    <div className="flex flex-col gap-3 sm:flex-row">
      <Input id="banner-media-url" type="url" value={url} disabled={busy} onChange={(e) => onUrl(e.target.value.trim())} placeholder="Paste a direct image or video URL" className="min-w-0 flex-1" />
      <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}><Upload /> {busy ? "Uploading…" : "Upload Here"}</Button>
      <input ref={input} type="file" accept="image/*,video/*" className="hidden" aria-label="Upload banner media" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void onUpload(file); }} />
    </div>
    {detected ? <p role="status" className="text-xs text-muted-foreground">{detected === "image" ? "Image" : "Video"} detected</p> : null}
    {detected ? <div className="aspect-video max-w-sm overflow-hidden rounded border border-border bg-muted">
      {kind === "video" ? <video src={url} controls muted playsInline className="h-full w-full object-contain" /> : <img src={url} alt="Banner preview" className="h-full w-full object-contain" />}
    </div> : null}
  </div>;
}

/* ---------------- Vouchers ---------------- */

function VouchersTab() {
  const [collections, setCollections] = useState<string[]>([]);
  useEffect(() => { listAdminProducts().then((ps) => setCollections([...new Set(ps.map((p) => p.collection))])).catch(() => setCollections([])); }, []);
  return <VouchersPanel collections={collections} />;
}
