"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Empty, ErrorState, Field, Sheet, Spinner, Switch } from "@/components/ui";
import { api } from "@/lib/client/api";
import { COFFEE_CATEGORIES } from "@/lib/config/catalog";
import { can } from "@/lib/permissions";
import { formatMoney, type Catalog } from "@/lib/pricing";
import { tierProgress } from "@/lib/rewards";
import type { CoffeeProduct, MerchProduct, Order, OrderStatus, Promotion, Reward, Role, Settings, Store, Tier, User } from "@/lib/types";

export interface AdminData {
  me: User;
  catalog: Catalog;
  stores: Store[];
  settings: Settings;
  promotions: Promotion[];
  rewards: Reward[];
  tiers: Tier[];
}
interface Props { data: AdminData; reload: () => Promise<void>; toast: (m: string) => void }

/* ───────── Shared pieces ───────── */
function Heading({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="t-title">{title}</h1>{sub && <p className="mt-2 text-ink-2">{sub}</p>}</div>
      {right}
    </div>
  );
}
const Card = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`rounded-[var(--radius-md)] bg-surface p-5 ${className}`}>{children}</div>;
const cents = (v: string) => Math.round(parseFloat(v || "0") * 100);
const dollars = (c: number) => (c / 100).toFixed(2);

/** Two-step button for actions that cannot be undone. */
function Confirm({ label, confirmLabel, onConfirm, className = "btn btn-secondary btn-sm" }: { label: string; confirmLabel: string; onConfirm: () => Promise<void> | void; className?: string }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  return (
    <button type="button" disabled={busy} className={`${className} ${armed ? "!border-critical !text-critical" : ""}`}
      onClick={async () => { if (!armed) { setArmed(true); return; } setBusy(true); try { await onConfirm(); } finally { setBusy(false); setArmed(false); } }}>
      {busy ? <Spinner size={14} /> : armed ? confirmLabel : label}
    </button>
  );
}

function useAction(toast: (m: string) => void) {
  return useCallback(async (fn: () => Promise<unknown>, done?: string) => {
    try { await fn(); if (done) toast(done); return true; }
    catch (e) { toast(e instanceof Error ? e.message : "Something went wrong"); return false; }
  }, [toast]);
}

/* ───────── Live orders ───────── */
const NEXT_ACTION: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  received: { to: "preparing", label: "Start preparing" },
  preparing: { to: "ready", label: "Mark ready" },
  ready: { to: "completed", label: "Complete" },
};

export function Orders({ data, toast }: Props) {
  const [storeId, setStoreId] = useState<string>(data.me.storeIds?.[0] ?? "");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [live, setLive] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);
  const run = useAction(toast);

  useEffect(() => {
    setOrders(null); seen.current = null;
    const es = new EventSource(`/api/admin/stream${storeId ? `?store=${storeId}` : ""}`);
    es.onmessage = (ev) => {
      const list = (JSON.parse(ev.data).orders ?? []) as Order[];
      if (seen.current) {
        const added = list.filter((o) => o.status === "received" && !seen.current!.has(o.id)).map((o) => o.id);
        if (added.length) { setFresh((f) => new Set([...f, ...added])); setTimeout(() => setFresh((f) => { const n = new Set(f); added.forEach((id) => n.delete(id)); return n; }), 6000); }
      }
      seen.current = new Set(list.map((o) => o.id));
      setOrders(list); setLive(true);
    };
    es.onerror = () => setLive(false);
    return () => es.close();
  }, [storeId]);

  const act = (o: Order, action: OrderStatus | "refund") => run(() => api(`/api/admin/orders/${o.id}`, { method: "POST", body: { action } }));
  const columns: { status: OrderStatus; title: string }[] = [{ status: "received", title: "New" }, { status: "preparing", title: "Preparing" }, { status: "ready", title: "Ready for pickup" }];
  const bar = orders?.filter((o) => o.hasPickup) ?? [];
  const toShip = orders?.filter((o) => !o.hasPickup && o.status === "received") ?? [];
  const done = orders?.filter((o) => o.status === "completed").slice(0, 12) ?? [];
  const sorted = (status: OrderStatus) => bar.filter((o) => o.status === status).sort((a, b) => a.pickupAt.localeCompare(b.pickupAt));

  return (
    <div>
      <Heading title="Live orders" sub="Orders move only when someone at the bar moves them. Customers see each change instantly."
        right={<div className="flex items-center gap-4">
          <span className="t-label flex items-center gap-2 text-ink-3" role="status"><span className={`h-2 w-2 rounded-full ${live ? "bg-positive" : "bg-critical"}`} />{live ? "Live" : "Reconnecting"}</span>
          <label><span className="sr-only">Store</span>
            <select className="field !min-h-11 !w-auto pr-8" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
              <option value="">All stores</option>{data.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></label>
        </div>} />

      {!orders ? <div className="grid h-60 place-items-center"><Spinner size={22} /></div> : (
        <>
          <div className="grid gap-5 lg:grid-cols-3">
            {columns.map((c) => {
              const list = sorted(c.status);
              return (
                <section key={c.status} aria-labelledby={`col-${c.status}`}>
                  <h2 id={`col-${c.status}`} className="t-label mb-3 flex items-center justify-between text-ink-3">{c.title}<span className="t-num">{list.length}</span></h2>
                  {list.length === 0 ? <div className="rounded-[var(--radius-md)] border border-dashed border-line-strong px-5 py-10 text-center text-[14px] text-ink-3">{c.status === "received" ? "No new orders. Enjoy the quiet." : "Nothing here."}</div> : (
                    <ul className="grid gap-3">{list.map((o) => <li key={o.id}><Ticket order={o} store={data.stores.find((s) => s.id === o.storeId)} fresh={fresh.has(o.id)} canCancel={can(data.me.role, "refunds.issue")} onAct={act} /></li>)}</ul>
                  )}
                </section>
              );
            })}
          </div>

          {toShip.length > 0 && (
            <section className="mt-12" aria-labelledby="ship-title">
              <h2 id="ship-title" className="t-label mb-3 text-ink-3">To ship · {toShip.length}</h2>
              <ul className="grid gap-3 lg:grid-cols-3">{toShip.map((o) => (
                <li key={o.id}><Card>
                  <div className="flex items-baseline justify-between"><p className="t-num text-[17px]">{o.number}</p><p className="t-small text-ink-3">{o.customer.name}</p></div>
                  <ul className="mt-3 grid gap-1 text-[14px]">{o.lines.map((l) => <li key={l.lineId}><span className="t-num text-ink-3">{l.quantity}×</span> {l.name.en} <span className="text-ink-3">{l.detail.join(" · ")}</span></li>)}</ul>
                  {o.shipping && <p className="t-small mt-3 text-ink-2">{o.shipping.line1}, {o.shipping.city} {o.shipping.postal}</p>}
                  <button type="button" className="btn btn-primary btn-sm mt-4 w-full" onClick={() => act(o, "completed")}>Mark shipped</button>
                </Card></li>))}
              </ul>
            </section>
          )}

          <section className="mt-12" aria-labelledby="done-title">
            <h2 id="done-title" className="t-label mb-3 text-ink-3">Recently completed</h2>
            {done.length === 0 ? <p className="text-[14px] text-ink-3">Completed orders from the last day appear here.</p> : (
              <ul className="divide-y divide-line border-y border-line">{done.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-4 py-3 text-[14px]"><span><span className="t-num mr-3">{o.number}</span>{o.customer.name}</span><span className="t-num text-ink-3">{o.lines.reduce((s, l) => s + l.quantity, 0)} items · {formatMoney(o.totals.total)}</span></li>))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Ticket({ order, store, fresh, canCancel, onAct }: { order: Order; store?: Store; fresh: boolean; canCancel: boolean; onAct: (o: Order, a: OrderStatus | "refund") => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t); }, []);
  const mins = Math.round((new Date(order.pickupAt).getTime() - Date.now()) / 60000);
  const time = new Date(order.pickupAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: store?.timezone });
  const next = NEXT_ACTION[order.status];
  const late = mins < 0 && order.status !== "ready";
  return (
    <article className={`rounded-[var(--radius-md)] bg-surface p-5 transition-shadow duration-300 ${fresh ? "ring-1 ring-ink" : ""}`} aria-label={`Order ${order.number} for ${order.customer.name}`}>
      <div className="flex items-start justify-between gap-3">
        <div><p className="t-num text-[20px] leading-none">{order.number}</p><p className="mt-2 text-[14px]">{order.customer.name}{order.customer.guest ? "" : " · Member"}</p></div>
        <div className="text-right"><p className={`t-num text-[15px] ${late ? "text-critical" : ""}`}>{time}</p><p className="t-label mt-1 text-ink-3">{order.status === "ready" ? "Waiting" : late ? `${-mins} min late` : mins <= 0 ? "Now" : `In ${mins} min`}{order.asap ? "" : " · Scheduled"}</p></div>
      </div>
      <ul className="mt-4 grid gap-3 border-t border-line pt-4">
        {order.lines.filter((l) => l.kind !== "giftcard").map((l) => (
          <li key={l.lineId} className="text-[15px]">
            <p><span className="t-num mr-2 text-ink-3">{l.quantity}×</span>{l.name.en}{l.fulfillment === "ship" && <span className="t-label ml-2 text-ink-3">Ships</span>}</p>
            {l.detail.length > 0 && <p className="t-small mt-0.5 text-ink-2">{l.detail.join(" · ")}</p>}
            {l.instructions && <p className="t-small mt-1 rounded-[var(--radius-xs)] bg-sunken px-2 py-1">Note: {l.instructions}</p>}
          </li>
        ))}
      </ul>
      {order.status === "ready" && <p className="t-small t-num mt-4 text-ink-3">Pickup code {order.pickupCode}</p>}
      <div className="mt-4 flex gap-2">
        {next && <button type="button" className="btn btn-primary btn-sm flex-1" disabled={busy} onClick={async () => { setBusy(true); await onAct(order, next.to); setBusy(false); }}>{busy ? <Spinner size={14} /> : next.label}</button>}
        {canCancel && order.status !== "ready" && <Confirm label="Cancel" confirmLabel="Refund & cancel" onConfirm={async () => { await onAct(order, "cancelled"); }} />}
      </div>
    </article>
  );
}

/* ───────── Menu ───────── */
export function Menu({ data, reload, toast }: Props) {
  const run = useAction(toast);
  const editable = can(data.me.role, "products.edit");
  const [editing, setEditing] = useState<CoffeeProduct | null>(null);
  const toggle = (p: CoffeeProduct, available: boolean) => run(async () => { await api(`/api/admin/products/${p.id}`, { method: "PATCH", body: { available } }); await reload(); }, available ? `${p.name.en} is back on the menu` : `${p.name.en} marked sold out`);
  return (
    <div>
      <Heading title="Menu" sub="Mark items sold out the moment they run out. Changes reach the app immediately." />
      {COFFEE_CATEGORIES.map((c) => {
        const list = data.catalog.coffee.filter((p) => p.category === c.id);
        if (!list.length) return null;
        return (
          <section key={c.id} className="mb-10" aria-labelledby={`cat-${c.id}`}>
            <h2 id={`cat-${c.id}`} className="t-label mb-2 text-ink-3">{c.label.en}</h2>
            <ul className="divide-y divide-line border-y border-line">
              {list.map((p) => (
                <li key={p.id} className="flex min-h-[64px] items-center gap-4 py-2">
                  <div className="min-w-0 flex-1"><p className={`truncate text-[15px] ${p.available ? "" : "text-ink-3 line-through"}`}>{p.name.en}</p><p className="t-small t-num text-ink-3">{formatMoney(p.price)} · {p.prepMinutes} min{p.seasonal ? " · Seasonal" : ""}{p.isNew ? " · New" : ""}</p></div>
                  {editable && <button type="button" className="t-label min-h-11 px-2 text-ink-2 underline underline-offset-4" onClick={() => setEditing(p)}>Edit</button>}
                  <Switch checked={p.available} onChange={(v) => toggle(p, v)} label={`${p.name.en} available`} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.name.en ?? ""} tall>
        {editing && <ProductForm product={editing} onSave={async (patch) => { if (await run(async () => { await api(`/api/admin/products/${editing.id}`, { method: "PATCH", body: patch }); await reload(); }, "Saved")) setEditing(null); }} />}
      </Sheet>
    </div>
  );
}

function ProductForm({ product, onSave }: { product: CoffeeProduct | MerchProduct; onSave: (patch: Record<string, unknown>) => Promise<void> }) {
  const coffee = product.kind === "coffee" ? product : null;
  const [f, setF] = useState({ nameEn: product.name.en, nameEs: product.name.es, descEn: product.description.en, descEs: product.description.es, price: dollars(product.price), prep: String(coffee?.prepMinutes ?? 0), seasonal: !!coffee?.seasonal, isNew: !!product.isNew, featured: !!coffee?.featured });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bind = (k: "nameEn" | "nameEs" | "descEn" | "descEs" | "price" | "prep") => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value }) });
  return (
    <form className="grid gap-4" noValidate onSubmit={async (e) => {
      e.preventDefault();
      if (!f.nameEn.trim() || !f.nameEs.trim()) { setError("A name is required in both languages."); return; }
      if (!(parseFloat(f.price) >= 0)) { setError("Enter a valid price."); return; }
      setBusy(true); setError(null);
      await onSave({ name: { en: f.nameEn, es: f.nameEs }, description: { en: f.descEn, es: f.descEs }, price: cents(f.price), isNew: f.isNew, ...(coffee ? { prepMinutes: Number(f.prep) || 0, seasonal: f.seasonal, featured: f.featured } : {}) });
      setBusy(false);
    }}>
      <div className="grid grid-cols-2 gap-3"><Field label="Name (English)"><input className="field" {...bind("nameEn")} /></Field><Field label="Nombre (Español)"><input className="field" lang="es" {...bind("nameEs")} /></Field></div>
      <Field label="Description (English)"><textarea className="field" {...bind("descEn")} /></Field>
      <Field label="Descripción (Español)"><textarea className="field" lang="es" {...bind("descEs")} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Base price (USD)"><input className="field" inputMode="decimal" {...bind("price")} /></Field>
        {coffee && <Field label="Prep time (minutes)"><input className="field" inputMode="numeric" {...bind("prep")} /></Field>}
      </div>
      <div className="border-t border-line">
        {([["isNew", "Show “New” label"], ...(coffee ? [["seasonal", "Seasonal selection"], ["featured", "Featured on Home"]] : [])] as [("isNew" | "seasonal" | "featured"), string][]).map(([k, label]) => (
          <div key={k} className="flex min-h-[56px] items-center justify-between border-b border-line text-[15px]">{label}<Switch checked={f[k]} onChange={(v) => setF({ ...f, [k]: v })} label={label} /></div>
        ))}
      </div>
      {error && <p role="alert" className="t-small text-critical">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <Spinner /> : "Save changes"}</button>
    </form>
  );
}

/* ───────── Inventory ───────── */
export function Inventory({ data, reload, toast }: Props) {
  const run = useAction(toast);
  const [editing, setEditing] = useState<MerchProduct | null>(null);
  const threshold = data.settings.lowStockThreshold;
  const low = data.catalog.merch.flatMap((m) => m.variants.filter((v) => v.stock <= threshold).map((v) => ({ m, v })));
  const setStock = (sku: string, stock: number) => run(async () => { await api("/api/admin/stock", { method: "PATCH", body: { sku, stock } }); await reload(); }, "Stock updated");
  return (
    <div>
      <Heading title="Inventory" sub="Stock is checked again at checkout, so the shop can never oversell." />
      {low.length > 0 && (
        <div role="status" className="mb-8 rounded-[var(--radius-md)] border border-critical/40 p-5">
          <p className="t-label flex items-center gap-2 text-critical"><Icon name="alert" size={16} />Low stock · {low.length} {low.length === 1 ? "variant" : "variants"} at {threshold} or fewer</p>
          <ul className="mt-3 grid gap-1 text-[14px] sm:grid-cols-2">{low.map(({ m, v }) => <li key={v.sku} className="flex justify-between gap-4"><span className="truncate">{m.name.en} · {v.color} · {v.size}</span><span className={`t-num ${v.stock === 0 ? "text-critical" : ""}`}>{v.stock === 0 ? "Sold out" : `${v.stock} left`}</span></li>)}</ul>
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        {data.catalog.merch.map((m) => (
          <Card key={m.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0"><h2 className="truncate text-[16px]">{m.name.en}</h2><p className="t-small t-num text-ink-3">{formatMoney(m.price)} · {m.variants.reduce((s, v) => s + v.stock, 0)} in stock{m.membersOnly ? " · Members only" : ""}</p></div>
              <div className="flex items-center gap-3">
                <button type="button" className="t-label min-h-11 px-2 text-ink-2 underline underline-offset-4" onClick={() => setEditing(m)}>Edit</button>
                <Switch checked={m.available} label={`${m.name.en} available`} onChange={(v) => run(async () => { await api(`/api/admin/products/${m.id}`, { method: "PATCH", body: { available: v } }); await reload(); })} />
              </div>
            </div>
            <table className="mt-4 w-full text-left text-[14px]">
              <thead><tr className="t-label text-ink-3"><th scope="col" className="py-2 font-medium">Color</th><th scope="col" className="py-2 font-medium">Size</th><th scope="col" className="py-2 text-right font-medium">Stock</th></tr></thead>
              <tbody>{m.variants.map((v) => (
                <tr key={v.sku} className="border-t border-line">
                  <td className="py-1.5 capitalize">{v.color}</td><td className="py-1.5">{v.size}</td>
                  <td className="py-1.5 text-right"><StockInput sku={v.sku} stock={v.stock} low={v.stock <= threshold} onSave={(n) => setStock(v.sku, n)} /></td>
                </tr>))}
              </tbody>
            </table>
          </Card>
        ))}
      </div>
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.name.en ?? ""} tall>
        {editing && <ProductForm product={editing} onSave={async (patch) => { if (await run(async () => { await api(`/api/admin/products/${editing.id}`, { method: "PATCH", body: patch }); await reload(); }, "Saved")) setEditing(null); }} />}
      </Sheet>
    </div>
  );
}

function StockInput({ sku, stock, low, onSave }: { sku: string; stock: number; low: boolean; onSave: (n: number) => void }) {
  const [v, setV] = useState(String(stock));
  useEffect(() => setV(String(stock)), [stock]);
  const commit = () => { const n = Math.max(0, Math.round(Number(v))); if (Number.isFinite(n) && n !== stock) onSave(n); else setV(String(stock)); };
  return <input aria-label={`Stock for ${sku}`} inputMode="numeric" className={`t-num h-11 w-20 rounded-[var(--radius-sm)] border bg-bg px-3 text-right text-[15px] ${low ? "border-critical/60" : "border-line"}`} value={v} onChange={(e) => setV(e.target.value.replace(/[^\d]/g, ""))} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />;
}

/* ───────── Stores ───────── */
const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function Stores({ data, reload, toast }: Props) {
  const owner = can(data.me.role, "settings.edit");
  return (
    <div>
      <Heading title="Stores" sub="Opening hours, preparation time and how many drinks each ten-minute pickup window can take." />
      <div className="grid gap-5 xl:grid-cols-2">{data.stores.map((s) => <StoreCard key={s.id} store={s} reload={reload} toast={toast} />)}</div>
      {owner && <SettingsCard data={data} reload={reload} toast={toast} />}
    </div>
  );
}

function StoreCard({ store, reload, toast }: { store: Store; reload: () => Promise<void>; toast: (m: string) => void }) {
  const run = useAction(toast);
  const [hours, setHours] = useState(store.hours);
  const [capacity, setCapacity] = useState(String(store.capacityPerSlot));
  const [prep, setPrep] = useState(String(store.basePrepMinutes));
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(hours) !== JSON.stringify(store.hours) || Number(capacity) !== store.capacityPerSlot || Number(prep) !== store.basePrepMinutes;
  const setDay = (day: number, patch: Partial<Store["hours"][number]>) => setHours(hours.map((h) => (h.day === day ? { ...h, ...patch } : h)));
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div><h2 className="text-[17px]">{store.name}</h2><p className="t-small text-ink-3">{store.address}, {store.city}</p></div>
        <div className="flex items-center gap-3 text-[14px]"><span className="text-ink-2">{store.acceptingOrders ? "Taking orders" : "Paused"}</span>
          <Switch checked={store.acceptingOrders} label={`${store.name} accepting orders`} onChange={(v) => run(async () => { await api(`/api/admin/stores/${store.id}`, { method: "PATCH", body: { acceptingOrders: v } }); await reload(); }, v ? "Online orders resumed" : "Online orders paused")} /></div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Field label="Drinks per 10-min window"><input className="field" inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/[^\d]/g, ""))} /></Field>
        <Field label="Base prep (minutes)"><input className="field" inputMode="numeric" value={prep} onChange={(e) => setPrep(e.target.value.replace(/[^\d]/g, ""))} /></Field>
      </div>
      <fieldset className="mt-5">
        <legend className="t-label mb-2 text-ink-3">Opening hours</legend>
        <div className="divide-y divide-line border-y border-line">
          {hours.map((h) => (
            <div key={h.day} className="flex min-h-[56px] flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-[14px]">
              <span className="w-24">{DAY[h.day]}</span>
              <input type="time" aria-label={`${DAY[h.day]} opens`} disabled={h.closed} value={h.open} onChange={(e) => setDay(h.day, { open: e.target.value })} className="t-num h-11 rounded-[var(--radius-sm)] border border-line bg-bg px-2 disabled:opacity-40" />
              <span aria-hidden="true" className="text-ink-3">–</span>
              <input type="time" aria-label={`${DAY[h.day]} closes`} disabled={h.closed} value={h.close} onChange={(e) => setDay(h.day, { close: e.target.value })} className="t-num h-11 rounded-[var(--radius-sm)] border border-line bg-bg px-2 disabled:opacity-40" />
              <label className="ml-auto flex min-h-11 items-center gap-2 text-ink-2"><input type="checkbox" className="h-4 w-4 accent-[var(--ink)]" checked={!!h.closed} onChange={(e) => setDay(h.day, { closed: e.target.checked })} />Closed</label>
            </div>
          ))}
        </div>
      </fieldset>
      <button type="button" className="btn btn-primary btn-sm mt-5" disabled={!dirty || busy} onClick={async () => { setBusy(true); await run(async () => { await api(`/api/admin/stores/${store.id}`, { method: "PATCH", body: { hours, capacityPerSlot: Number(capacity), basePrepMinutes: Number(prep) } }); await reload(); }, "Store saved"); setBusy(false); }}>{busy ? <Spinner size={14} /> : "Save changes"}</button>
    </Card>
  );
}

function SettingsCard({ data, reload, toast }: Props) {
  const run = useAction(toast);
  const s = data.settings;
  const [f, setF] = useState({ tax: (s.taxRate * 100).toFixed(2), fee: dollars(s.serviceFee), ship: dollars(s.shippingFlat), free: dollars(s.freeShippingOver), low: String(s.lowStockThreshold) });
  const bind = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }), inputMode: "decimal" as const, className: "field" });
  return (
    <Card className="mt-5">
      <h2 className="text-[17px]">Commerce settings</h2><p className="t-small text-ink-3">Owner only. Applied to every new order.</p>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Field label="Tax rate (%)"><input {...bind("tax")} /></Field>
        <Field label="Service fee ($)"><input {...bind("fee")} /></Field>
        <Field label="Shipping ($)"><input {...bind("ship")} /></Field>
        <Field label="Free shipping over ($)"><input {...bind("free")} /></Field>
        <Field label="Low-stock alert at"><input {...bind("low")} /></Field>
      </div>
      <button type="button" className="btn btn-primary btn-sm mt-5" onClick={() => run(async () => { await api("/api/admin/settings", { method: "PATCH", body: { taxRate: parseFloat(f.tax) / 100, serviceFee: cents(f.fee), shippingFlat: cents(f.ship), freeShippingOver: cents(f.free), lowStockThreshold: Number(f.low) } }); await reload(); }, "Settings saved")}>Save settings</button>
    </Card>
  );
}

/* ───────── Customers ───────── */
type CustomerRow = User & { orders: number; spent: number; lastOrderAt?: string };

export function Customers({ data, toast }: Props) {
  const run = useAction(toast);
  const [rows, setRows] = useState<CustomerRow[] | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState("");
  const load = useCallback(() => api<{ customers: CustomerRow[] }>("/api/admin/customers").then((d) => { setRows(d.customers); setError(false); }).catch(() => setError(true)), []);
  useEffect(() => { load(); }, [load]);
  const owner = can(data.me.role, "staff.edit");
  const list = rows?.filter((r) => `${r.name} ${r.email}`.toLowerCase().includes(q.toLowerCase())) ?? [];
  if (error) return <ErrorState onRetry={load} />;
  return (
    <div>
      <Heading title="Customers" sub="Members, their points and their history. Owners can also assign staff roles here."
        right={<label><span className="sr-only">Search customers</span><input type="search" className="field !min-h-11 w-64" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} /></label>} />
      {!rows ? <div className="grid h-40 place-items-center"><Spinner /></div> : list.length === 0 ? <Empty icon="users" title="No one matches." /> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead><tr className="t-label text-ink-3">{["Name", "Tier", "Points", "Orders", "Spent", "Role"].map((h, i) => <th key={h} scope="col" className={`py-3 font-medium ${i >= 2 && i <= 4 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <th scope="row" className="py-3 font-normal"><span className="block">{r.name}</span><span className="t-small text-ink-3">{r.email}</span></th>
                <td>{tierProgress(data.tiers, r.lifetimePoints).current.name.en}</td>
                <td className="t-num text-right">{r.points.toLocaleString()}</td>
                <td className="t-num text-right">{r.orders}</td>
                <td className="t-num text-right">{formatMoney(r.spent)}</td>
                <td className="pl-4">{owner && r.id !== data.me.id ? (
                  <select aria-label={`Role for ${r.name}`} className="h-11 rounded-[var(--radius-sm)] border border-line bg-bg px-2 capitalize" value={r.role}
                    onChange={(e) => run(async () => { await api(`/api/admin/users/${r.id}`, { method: "PATCH", body: { role: e.target.value as Role } }); await load(); }, "Role updated")}>
                    {(["customer", "barista", "manager", "owner"] as const).map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>) : <span className="capitalize">{r.role}</span>}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ───────── Promotions ───────── */
export function Promotions({ data, reload, toast }: Props) {
  const run = useAction(toast);
  const blank = { code: "", type: "percent" as Promotion["type"], value: "10", min: "0", appliesTo: "all" as Promotion["appliesTo"], en: "", es: "" };
  const [f, setF] = useState(blank);
  const save = (p: Promotion, msg: string) => run(async () => { await api("/api/admin/promotions", { method: "POST", body: p }); await reload(); }, msg);
  return (
    <div>
      <Heading title="Promotions" sub="Discount codes customers can enter at checkout." />
      <ul className="divide-y divide-line border-y border-line">
        {data.promotions.length === 0 && <li className="py-6 text-ink-3">No codes yet.</li>}
        {data.promotions.map((p) => (
          <li key={p.code} className="flex min-h-[68px] flex-wrap items-center gap-4 py-2">
            <div className="min-w-0 flex-1"><p className="t-num text-[15px] tracking-[0.08em]">{p.code}</p><p className="t-small text-ink-3">{p.type === "percent" ? `${p.value}% off` : `${formatMoney(p.value)} off`} · {p.appliesTo === "all" ? "everything" : p.appliesTo}{p.minSubtotal ? ` · over ${formatMoney(p.minSubtotal)}` : ""}</p></div>
            <Switch checked={p.active} label={`${p.code} active`} onChange={(v) => save({ ...p, active: v }, v ? "Code activated" : "Code paused")} />
            <Confirm label="Delete" confirmLabel="Confirm delete" onConfirm={async () => { await run(async () => { await api(`/api/admin/promotions/${p.code}`, { method: "DELETE" }); await reload(); }, "Code deleted"); }} />
          </li>
        ))}
      </ul>
      <Card className="mt-8">
        <h2 className="text-[17px]">New code</h2>
        <form className="mt-4 grid gap-3 lg:grid-cols-6" noValidate onSubmit={async (e) => {
          e.preventDefault();
          if (f.code.trim().length < 3 || !f.en.trim()) { toast("Add a code (3+ characters) and a description."); return; }
          if (await save({ code: f.code, type: f.type, value: f.type === "percent" ? Number(f.value) : cents(f.value), minSubtotal: cents(f.min), appliesTo: f.appliesTo, active: true, description: { en: f.en, es: f.es || f.en } }, "Code created")) setF(blank);
        }}>
          <Field label="Code"><input className="field uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} /></Field>
          <Field label="Type"><select className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Promotion["type"] })}><option value="percent">Percent off</option><option value="amount">Amount off</option></select></Field>
          <Field label={f.type === "percent" ? "Percent" : "Amount ($)"}><input className="field" inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
          <Field label="Minimum ($)"><input className="field" inputMode="decimal" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} /></Field>
          <Field label="Applies to"><select className="field" value={f.appliesTo} onChange={(e) => setF({ ...f, appliesTo: e.target.value as Promotion["appliesTo"] })}><option value="all">Everything</option><option value="coffee">Coffee</option><option value="merch">Merchandise</option></select></Field>
          <div className="flex items-end"><button type="submit" className="btn btn-primary w-full">Create</button></div>
          <div className="lg:col-span-3"><Field label="Description (English)"><input className="field" value={f.en} onChange={(e) => setF({ ...f, en: e.target.value })} /></Field></div>
          <div className="lg:col-span-3"><Field label="Descripción (Español)"><input className="field" lang="es" value={f.es} onChange={(e) => setF({ ...f, es: e.target.value })} /></Field></div>
        </form>
      </Card>
    </div>
  );
}

/* ───────── Rewards ───────── */
export function RewardsAdmin({ data, reload, toast }: Props) {
  const run = useAction(toast);
  const [ppd, setPpd] = useState(String(data.settings.pointsPerDollar));
  const [tiers, setTiers] = useState(data.tiers.map((t) => ({ id: t.id, name: t.name.en, threshold: String(t.threshold), multiplier: String(t.multiplier) })));
  const [n, setN] = useState({ en: "", es: "", points: "500", value: "5.00" });
  const saveReward = (r: Reward, msg: string) => run(async () => { await api("/api/admin/rewards", { method: "POST", body: r }); await reload(); }, msg);
  return (
    <div>
      <Heading title="Rewards" sub="Every rule of the ATMOSFÉRA Club. Changes apply to the next order." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h2 className="text-[17px]">Earning</h2>
          <div className="mt-4 flex items-end gap-3"><div className="flex-1"><Field label="Points per dollar"><input className="field" inputMode="numeric" value={ppd} onChange={(e) => setPpd(e.target.value.replace(/[^\d]/g, ""))} /></Field></div>
            <button type="button" className="btn btn-primary" onClick={() => run(async () => { await api("/api/admin/settings", { method: "PATCH", body: { pointsPerDollar: Number(ppd) } }); await reload(); }, "Earning rate saved")}>Save</button></div>
        </Card>
        <Card>
          <h2 className="text-[17px]">Tiers</h2>
          <div className="mt-4 grid gap-3">
            {tiers.map((t, i) => (
              <div key={t.id} className="grid grid-cols-[1fr_1fr_1fr] items-end gap-3">
                <p className="pb-4 text-[15px]">{t.name}</p>
                <Field label="Lifetime points"><input className="field" inputMode="numeric" disabled={t.id === "member"} value={t.threshold} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, threshold: e.target.value.replace(/[^\d]/g, "") } : x)))} /></Field>
                <Field label="Points multiplier"><input className="field" inputMode="decimal" value={t.multiplier} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, multiplier: e.target.value } : x)))} /></Field>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-primary btn-sm mt-4" onClick={() => run(async () => { await api("/api/admin/tiers", { method: "POST", body: { tiers: tiers.map((t) => ({ id: t.id, threshold: Number(t.threshold), multiplier: parseFloat(t.multiplier) })) } }); await reload(); }, "Tiers saved")}>Save tiers</button>
        </Card>
      </div>

      <h2 className="t-label mb-2 mt-10 text-ink-3">Reward catalog</h2>
      <ul className="divide-y divide-line border-y border-line">
        {[...data.rewards].sort((a, b) => a.points - b.points).map((r) => <RewardRow key={r.id} reward={r} onSave={saveReward} />)}
      </ul>
      <Card className="mt-8">
        <h2 className="text-[17px]">New reward</h2>
        <form className="mt-4 grid gap-3 lg:grid-cols-5" noValidate onSubmit={async (e) => {
          e.preventDefault();
          if (!n.en.trim()) { toast("Give the reward a name."); return; }
          if (await saveReward({ id: "", name: { en: n.en, es: n.es || n.en }, description: { en: "", es: "" }, points: Number(n.points), value: cents(n.value), active: true }, "Reward created")) setN({ en: "", es: "", points: "500", value: "5.00" });
        }}>
          <Field label="Name (English)"><input className="field" value={n.en} onChange={(e) => setN({ ...n, en: e.target.value })} /></Field>
          <Field label="Nombre (Español)"><input className="field" lang="es" value={n.es} onChange={(e) => setN({ ...n, es: e.target.value })} /></Field>
          <Field label="Points"><input className="field" inputMode="numeric" value={n.points} onChange={(e) => setN({ ...n, points: e.target.value.replace(/[^\d]/g, "") })} /></Field>
          <Field label="Value ($)"><input className="field" inputMode="decimal" value={n.value} onChange={(e) => setN({ ...n, value: e.target.value })} /></Field>
          <div className="flex items-end"><button type="submit" className="btn btn-primary w-full">Create</button></div>
        </form>
      </Card>
    </div>
  );
}

function RewardRow({ reward, onSave }: { reward: Reward; onSave: (r: Reward, msg: string) => Promise<boolean> }) {
  const [points, setPoints] = useState(String(reward.points));
  const [value, setValue] = useState(dollars(reward.value));
  const dirty = Number(points) !== reward.points || cents(value) !== reward.value;
  return (
    <li className="flex min-h-[68px] flex-wrap items-center gap-3 py-2">
      <div className="min-w-[160px] flex-1"><p className="text-[15px]">{reward.name.en}</p><p className="t-small text-ink-3">{reward.description.en}</p></div>
      <label className="flex items-center gap-2 text-[13px] text-ink-3">Points<input aria-label={`Points for ${reward.name.en}`} inputMode="numeric" className="t-num h-11 w-24 rounded-[var(--radius-sm)] border border-line bg-bg px-3 text-right text-[15px] text-ink" value={points} onChange={(e) => setPoints(e.target.value.replace(/[^\d]/g, ""))} /></label>
      <label className="flex items-center gap-2 text-[13px] text-ink-3">Value $<input aria-label={`Value of ${reward.name.en}`} inputMode="decimal" className="t-num h-11 w-24 rounded-[var(--radius-sm)] border border-line bg-bg px-3 text-right text-[15px] text-ink" value={value} onChange={(e) => setValue(e.target.value)} /></label>
      <button type="button" className="btn btn-secondary btn-sm" disabled={!dirty} onClick={() => onSave({ ...reward, points: Number(points), value: cents(value) }, "Reward saved")}>Save</button>
      <Switch checked={reward.active} label={`${reward.name.en} active`} onChange={(v) => onSave({ ...reward, active: v }, v ? "Reward activated" : "Reward paused")} />
    </li>
  );
}

/* ───────── Analytics ───────── */
interface Stats { days: number; revenue: number; orders: number; average: number; refunded: number; tips: number; coffee: number; merch: number; series: { date: string; revenue: number; orders: number }[]; top: { name: string; quantity: number; revenue: number }[]; byStore: Record<string, number> }

export function Analytics({ data }: Props) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(() => api<Stats>("/api/admin/analytics").then((d) => { setStats(d); setError(false); }).catch(() => setError(true)), []);
  useEffect(() => { load(); }, [load]);
  const max = useMemo(() => Math.max(1, ...(stats?.series.map((s) => s.revenue) ?? [1])), [stats]);
  if (error) return <ErrorState onRetry={load} />;
  if (!stats) return <div className="grid h-60 place-items-center"><Spinner size={22} /></div>;
  const kpis = [["Revenue", formatMoney(stats.revenue)], ["Orders", String(stats.orders)], ["Average order", formatMoney(stats.average)], ["Tips", formatMoney(stats.tips)], ["Refunded / cancelled", String(stats.refunded)]];
  return (
    <div>
      <Heading title="Sales" sub={`The last ${stats.days} days, across all stores.`} right={<button type="button" className="btn btn-secondary btn-sm" onClick={load}>Refresh</button>} />
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-md)] bg-line lg:grid-cols-5">
        {kpis.map(([k, v]) => <div key={k} className="bg-surface p-5"><dt className="t-label text-ink-3">{k}</dt><dd className="t-title t-num mt-3">{v}</dd></div>)}
      </dl>

      {stats.orders === 0 ? <Empty icon="chart" title="No sales in this period yet." body="Place a test order from the customer app and it will appear here." /> : (
        <>
          <Card className="mt-5">
            <h2 className="t-label text-ink-3">Revenue by day</h2>
            <div className="mt-6 flex h-44 items-end gap-1.5" role="img" aria-label={`Daily revenue for the last ${stats.days} days. Highest day ${formatMoney(max)}.`}>
              {stats.series.map((s) => (
                <div key={s.date} className="group relative flex h-full flex-1 flex-col justify-end" title={`${s.date}: ${formatMoney(s.revenue)} · ${s.orders} orders`}>
                  <div className="w-full rounded-t-[2px] bg-ink transition-[height] duration-300" style={{ height: `${Math.max(s.revenue > 0 ? 2 : 0.5, (s.revenue / max) * 100)}%`, opacity: s.revenue > 0 ? 1 : 0.15 }} />
                </div>
              ))}
            </div>
            <div className="t-small t-num mt-2 flex justify-between text-ink-3"><span>{stats.series[0]?.date.slice(5)}</span><span>{stats.series.at(-1)?.date.slice(5)}</span></div>
            <table className="sr-only"><caption>Revenue by day</caption><tbody>{stats.series.map((s) => <tr key={s.date}><th scope="row">{s.date}</th><td>{formatMoney(s.revenue)}</td><td>{s.orders} orders</td></tr>)}</tbody></table>
          </Card>
          <div className="mt-5 grid gap-5 xl:grid-cols-2">
            <Card>
              <h2 className="t-label text-ink-3">Best sellers</h2>
              <ol className="mt-3 divide-y divide-line">{stats.top.map((t, i) => <li key={t.name} className="flex items-center justify-between gap-4 py-3 text-[14px]"><span><span className="t-num mr-3 text-ink-3">{String(i + 1).padStart(2, "0")}</span>{t.name}</span><span className="t-num text-ink-2">{t.quantity} · {formatMoney(t.revenue)}</span></li>)}</ol>
            </Card>
            <Card>
              <h2 className="t-label text-ink-3">Mix</h2>
              <dl className="mt-3 divide-y divide-line text-[14px]">
                <div className="flex justify-between py-3"><dt>Coffee & bakery</dt><dd className="t-num">{formatMoney(stats.coffee)}</dd></div>
                <div className="flex justify-between py-3"><dt>Merchandise</dt><dd className="t-num">{formatMoney(stats.merch)}</dd></div>
                {data.stores.map((s) => <div key={s.id} className="flex justify-between py-3"><dt>{s.name}</dt><dd className="t-num">{formatMoney(stats.byStore[s.id] ?? 0)}</dd></div>)}
              </dl>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

/* ───────── Refunds ───────── */
export function Refunds({ toast }: Props) {
  const run = useAction(toast);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(() => api<{ orders: Order[] }>("/api/admin/orders").then((d) => { setOrders(d.orders); setError(false); }).catch(() => setError(true)), []);
  useEffect(() => { load(); }, [load]);
  if (error) return <ErrorState onRetry={load} />;
  if (!orders) return <div className="grid h-60 place-items-center"><Spinner size={22} /></div>;
  const paid = orders.filter((o) => o.payment.status === "succeeded");
  const refunded = orders.filter((o) => o.payment.status === "refunded");
  return (
    <div>
      <Heading title="Refunds" sub="Refunds return the full amount to the original payment method, restore stock and reverse points." />
      <h2 className="t-label mb-2 text-ink-3">Paid orders · last 36 hours</h2>
      {paid.length === 0 ? <p className="border-y border-line py-6 text-ink-3">No refundable orders.</p> : (
        <ul className="divide-y divide-line border-y border-line">{paid.map((o) => (
          <li key={o.id} className="flex min-h-[68px] flex-wrap items-center gap-4 py-2">
            <div className="min-w-0 flex-1"><p className="text-[15px]"><span className="t-num mr-3">{o.number}</span>{o.customer.name}</p><p className="t-small truncate text-ink-3">{o.lines.map((l) => `${l.quantity}× ${l.name.en}`).join(", ")} · {o.payment.method.replace("_", " ")} · {o.status}</p></div>
            <span className="t-num text-[15px]">{formatMoney(o.totals.total)}</span>
            <Confirm label="Refund" confirmLabel={`Refund ${formatMoney(o.totals.total)}`} onConfirm={async () => { await run(async () => { await api(`/api/admin/orders/${o.id}`, { method: "POST", body: { action: "refund" } }); await load(); }, `Order ${o.number} refunded`); }} />
          </li>))}
        </ul>
      )}
      {refunded.length > 0 && (<>
        <h2 className="t-label mb-2 mt-10 text-ink-3">Refunded</h2>
        <ul className="divide-y divide-line border-y border-line">{refunded.map((o) => (
          <li key={o.id} className="flex items-center justify-between gap-4 py-3 text-[14px]"><span><span className="t-num mr-3">{o.number}</span>{o.customer.name}<span className="ml-3 text-ink-3">by {o.history.at(-1)?.by ?? "staff"}</span></span><span className="t-num text-ink-2">{formatMoney(o.totals.total)}</span></li>))}
        </ul>
      </>)}
    </div>
  );
}
