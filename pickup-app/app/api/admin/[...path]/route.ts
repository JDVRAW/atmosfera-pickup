import { body, route } from "@/lib/server/http";
import { HttpError, publicUser, requirePermission } from "@/lib/server/auth";
import { advance, refund } from "@/lib/server/orders";
import { repo } from "@/lib/server/repo";
import { can } from "@/lib/permissions";
import type { CoffeeProduct, MerchProduct, OrderStatus, Promotion, Reward, Role, Settings, Store, Tier } from "@/lib/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ path: string[] }> };

const int = (v: unknown, min: number, max: number) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, "Invalid number");
  return n;
};
const localized = (v: unknown) => {
  const o = v as { en?: string; es?: string };
  if (!o || typeof o.en !== "string" || typeof o.es !== "string") throw new HttpError(400, "Invalid text");
  return { en: o.en.trim().slice(0, 300), es: o.es.trim().slice(0, 300) };
};

export const GET = route(async (req: Request, ctx: Ctx) => {
  const [resource] = (await ctx.params).path;
  const r = repo();
  const url = new URL(req.url);

  if (resource === "overview") {
    const me = await requirePermission("orders.view");
    const [catalog, stores, settings, promotions, rewards, tiers] = await Promise.all([r.getCatalog(), r.getStores(), r.getSettings(), r.getPromotions(), r.getRewards(), r.getTiers()]);
    return { me: publicUser(me), catalog, stores, settings, promotions, rewards, tiers };
  }
  if (resource === "orders") {
    await requirePermission("orders.view");
    const since = new Date(Date.now() - 36 * 3_600_000).toISOString();
    const orders = (await r.listOrders({ storeId: url.searchParams.get("store") || undefined, since })).filter((o) => o.status !== "pending_payment");
    return { orders };
  }
  if (resource === "customers") {
    await requirePermission("customers.view");
    const [users, orders] = await Promise.all([r.listUsers(), r.listOrders({ limit: 1000 })]);
    return {
      customers: users.map((u) => {
        const mine = orders.filter((o) => o.customer.id === u.id && ["received", "preparing", "ready", "completed"].includes(o.status));
        return { ...publicUser(u), orders: mine.length, spent: mine.reduce((s, o) => s + o.totals.total, 0), lastOrderAt: mine[0]?.createdAt };
      }),
    };
  }
  if (resource === "analytics") {
    await requirePermission("analytics.view");
    const days = 14;
    const since = new Date(Date.now() - days * 86_400_000).toISOString();
    const orders = (await r.listOrders({ since, limit: 5000 })).filter((o) => ["received", "preparing", "ready", "completed"].includes(o.status));
    const refunded = (await r.listOrders({ since, statuses: ["refunded", "cancelled"], limit: 1000 })).length;
    const byDay: Record<string, { revenue: number; orders: number }> = {};
    for (let i = days - 1; i >= 0; i--) byDay[new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10)] = { revenue: 0, orders: 0 };
    const items: Record<string, { name: string; quantity: number; revenue: number }> = {};
    const byStore: Record<string, number> = {};
    let coffee = 0, merch = 0, tips = 0;
    for (const o of orders) {
      const d = byDay[o.createdAt.slice(0, 10)];
      if (d) { d.revenue += o.totals.total; d.orders++; }
      byStore[o.storeId] = (byStore[o.storeId] ?? 0) + o.totals.total;
      tips += o.totals.tip;
      for (const l of o.lines) {
        if (l.kind === "coffee") coffee += l.total; else if (l.kind === "merch") merch += l.total;
        const k = l.productId ?? l.kind;
        (items[k] ??= { name: l.name.en, quantity: 0, revenue: 0 });
        items[k].quantity += l.quantity; items[k].revenue += l.total;
      }
    }
    const revenue = orders.reduce((s, o) => s + o.totals.total, 0);
    return {
      days, revenue, orders: orders.length, average: orders.length ? Math.round(revenue / orders.length) : 0, refunded, tips, coffee, merch,
      series: Object.entries(byDay).map(([date, v]) => ({ date, ...v })),
      top: Object.values(items).sort((a, b) => b.revenue - a.revenue).slice(0, 8),
      byStore,
    };
  }
  throw new HttpError(404, "Not found");
});

export const POST = route(async (req: Request, ctx: Ctx) => {
  const [resource, id] = (await ctx.params).path;
  const r = repo();

  if (resource === "orders" && id) {
    const { action } = await body<{ action: OrderStatus | "refund" }>(req);
    if (action === "refund" || action === "cancelled") {
      const staff = await requirePermission("refunds.issue");
      return { order: action === "refund" ? await refund(id, staff) : await advance(id, "cancelled", staff) };
    }
    const staff = await requirePermission("orders.advance");
    return { order: await advance(id, action, staff) };
  }
  if (resource === "promotions") {
    await requirePermission("promotions.edit");
    const b = await body<Promotion>(req);
    const code = String(b.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
    if (code.length < 3) throw new HttpError(400, "Code must be at least 3 characters");
    const type = b.type === "amount" ? "amount" : "percent";
    const promo: Promotion = {
      code, type, value: int(b.value, 1, type === "percent" ? 100 : 50000), minSubtotal: int(b.minSubtotal ?? 0, 0, 100000), active: b.active !== false,
      appliesTo: (["all", "coffee", "merch"] as const).includes(b.appliesTo) ? b.appliesTo : "all", description: localized(b.description),
    };
    await r.upsertPromotion(promo);
    return { promotions: await r.getPromotions() };
  }
  if (resource === "rewards") {
    await requirePermission("rewards.edit");
    const b = await body<Reward>(req);
    const reward: Reward = { id: String(b.id || `r-${Date.now().toString(36)}`).slice(0, 40), name: localized(b.name), description: localized(b.description), points: int(b.points, 1, 100000), value: int(b.value, 0, 100000), active: b.active !== false };
    await r.upsertReward(reward);
    return { rewards: await r.getRewards() };
  }
  if (resource === "tiers") {
    await requirePermission("rewards.edit");
    const { tiers } = await body<{ tiers: Tier[] }>(req);
    const current = await r.getTiers();
    const next = current.map((t) => {
      const patch = tiers.find((x) => x.id === t.id);
      return patch ? { ...t, threshold: t.id === "member" ? 0 : int(patch.threshold, 0, 1_000_000), multiplier: Math.min(5, Math.max(1, Number(patch.multiplier) || 1)) } : t;
    });
    await r.saveTiers(next);
    return { tiers: next };
  }
  throw new HttpError(404, "Not found");
});

export const PATCH = route(async (req: Request, ctx: Ctx) => {
  const [resource, id] = (await ctx.params).path;
  const r = repo();

  if (resource === "products" && id) {
    const b = await body<Partial<Omit<CoffeeProduct, "kind" | "category" | "art"> & Pick<MerchProduct, "limited" | "membersOnly">>>(req);
    const keys = Object.keys(b);
    const me = await requirePermission(keys.every((k) => k === "available") ? "products.availability" : "products.edit");
    const patch: Record<string, unknown> = {};
    if (typeof b.available === "boolean") patch.available = b.available;
    if (can(me.role, "products.edit")) {
      if (b.price != null) patch.price = int(b.price, 0, 1_000_000);
      if (b.name) patch.name = localized(b.name);
      if (b.description) patch.description = localized(b.description);
      if (b.notes) patch.notes = localized(b.notes);
      for (const k of ["seasonal", "featured", "isNew", "limited", "membersOnly"] as const) if (typeof b[k] === "boolean") patch[k] = b[k];
      if (b.prepMinutes != null) patch.prepMinutes = int(b.prepMinutes, 0, 60);
    }
    const product = await r.updateProduct(id, patch);
    if (!product) throw new HttpError(404, "Product not found");
    return { product };
  }
  if (resource === "stock") {
    await requirePermission("inventory.edit");
    const { sku, stock } = await body<{ sku: string; stock: number }>(req);
    if (!(await r.setStock(String(sku), int(stock, 0, 100000)))) throw new HttpError(404, "Variant not found");
    return { ok: true };
  }
  if (resource === "stores" && id) {
    await requirePermission("stores.edit");
    const b = await body<Partial<Store>>(req);
    const patch: Partial<Store> = {};
    if (typeof b.acceptingOrders === "boolean") patch.acceptingOrders = b.acceptingOrders;
    if (b.capacityPerSlot != null) patch.capacityPerSlot = int(b.capacityPerSlot, 0, 500);
    if (b.basePrepMinutes != null) patch.basePrepMinutes = int(b.basePrepMinutes, 0, 120);
    if (Array.isArray(b.hours)) {
      const ok = b.hours.length === 7 && b.hours.every((h) => /^\d{2}:\d{2}$/.test(h.open) && /^\d{2}:\d{2}$/.test(h.close) && h.day >= 0 && h.day <= 6 && (h.closed || h.open < h.close));
      if (!ok) throw new HttpError(400, "Opening time must be before closing time");
      patch.hours = b.hours.map((h) => ({ day: h.day, open: h.open, close: h.close, closed: !!h.closed }));
    }
    const store = await r.updateStore(id, patch);
    if (!store) throw new HttpError(404, "Store not found");
    return { store };
  }
  if (resource === "settings") {
    await requirePermission("settings.edit");
    const b = await body<Partial<Settings>>(req);
    const patch: Partial<Settings> = {};
    if (b.taxRate != null) { const t = Number(b.taxRate); if (!(t >= 0 && t <= 0.5)) throw new HttpError(400, "Invalid tax rate"); patch.taxRate = t; }
    if (b.serviceFee != null) patch.serviceFee = int(b.serviceFee, 0, 5000);
    if (b.shippingFlat != null) patch.shippingFlat = int(b.shippingFlat, 0, 50000);
    if (b.freeShippingOver != null) patch.freeShippingOver = int(b.freeShippingOver, 0, 10_000_000);
    if (b.pointsPerDollar != null) patch.pointsPerDollar = int(b.pointsPerDollar, 0, 1000);
    if (b.lowStockThreshold != null) patch.lowStockThreshold = int(b.lowStockThreshold, 0, 1000);
    return { settings: await r.updateSettings(patch) };
  }
  if (resource === "users" && id) {
    const me = await requirePermission("staff.edit");
    const { role } = await body<{ role: Role }>(req);
    if (!(["customer", "barista", "manager", "owner"] as const).includes(role)) throw new HttpError(400, "Invalid role");
    if (id === me.id) throw new HttpError(409, "You cannot change your own role");
    const user = await r.updateUser(id, { role });
    if (!user) throw new HttpError(404, "User not found");
    return { user: publicUser(user) };
  }
  throw new HttpError(404, "Not found");
});

export const DELETE = route(async (_req: Request, ctx: Ctx) => {
  const [resource, id] = (await ctx.params).path;
  if (resource === "promotions" && id) {
    await requirePermission("promotions.edit");
    await repo().deletePromotion(id);
    return { promotions: await repo().getPromotions() };
  }
  throw new HttpError(404, "Not found");
});
