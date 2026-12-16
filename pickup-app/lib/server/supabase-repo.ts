import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { MODIFIER_GROUPS } from "../config/catalog";
import type { CoffeeProduct, GiftCard, MerchProduct, Order, Promotion, Reward, Settings, Store, StoredUser, Tier } from "../types";
import { env } from "./env";
import type { Repo } from "./repo";

/**
 * PostgreSQL implementation (see /supabase/migrations/0001_init.sql).
 * Uses the service-role key and therefore must only ever run on the server.
 */
let client: SupabaseClient | null = null;
const db = () => (client ??= createClient(env.supabaseUrl, env.supabaseServiceKey, { auth: { persistSession: false, autoRefreshToken: false } }));

function ok<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data as T;
}

/* Row ⇄ model mapping */
type ProductRow = { id: string; kind: string; slug: string; category: string; price: number; available: boolean; data: Record<string, unknown>; merch_variants?: { sku: string; color: string; size: string; stock: number; sort: number }[] };
const toProduct = (r: ProductRow): CoffeeProduct | MerchProduct => {
  const base = { ...r.data, id: r.id, kind: r.kind, slug: r.slug, category: r.category, price: r.price, available: r.available };
  if (r.kind === "merch") {
    const variants = [...(r.merch_variants ?? [])].sort((a, b) => a.sort - b.sort).map(({ sku, color, size, stock }) => ({ sku, color, size, stock }));
    return { ...base, variants } as unknown as MerchProduct;
  }
  return base as unknown as CoffeeProduct;
};
export const productRow = (p: CoffeeProduct | MerchProduct, sort = 0) => {
  const { id, kind, slug, category, price, available, ...rest } = p as unknown as Record<string, unknown> & { id: string; kind: string; slug: string; category: string; price: number; available: boolean };
  const data = { ...rest } as Record<string, unknown>;
  delete data.variants;
  return { id, kind, slug, category, price, available, sort, data };
};

type StoreRow = { id: string; name: string; address: string; city: string; lat: number; lng: number; timezone: string; hours: Store["hours"]; capacity_per_slot: number; base_prep_minutes: number; accepting_orders: boolean; phone: string };
const toStore = (r: StoreRow): Store => ({ id: r.id, name: r.name, address: r.address, city: r.city, lat: r.lat, lng: r.lng, timezone: r.timezone, hours: r.hours, capacityPerSlot: r.capacity_per_slot, basePrepMinutes: r.base_prep_minutes, acceptingOrders: r.accepting_orders, phone: r.phone });
export const storeRow = (s: Partial<Store>) => {
  const out: Record<string, unknown> = {};
  const map: Record<string, string> = { capacityPerSlot: "capacity_per_slot", basePrepMinutes: "base_prep_minutes", acceptingOrders: "accepting_orders" };
  for (const [k, v] of Object.entries(s)) out[map[k] ?? k] = v;
  return out;
};

type UserRow = { id: string; email: string; name: string; role: StoredUser["role"]; password_hash: string; member_number: string; points: number; lifetime_points: number; birthday: string | null; store_ids: string[] | null; created_at: string };
const toUser = (r: UserRow): StoredUser => ({ id: r.id, email: r.email, name: r.name, role: r.role, passwordHash: r.password_hash, memberNumber: r.member_number, points: r.points, lifetimePoints: r.lifetime_points, birthday: r.birthday ?? undefined, storeIds: r.store_ids ?? undefined, createdAt: r.created_at });
export const userRow = (u: Partial<StoredUser>) => {
  const out: Record<string, unknown> = {};
  const map: Record<string, string> = { passwordHash: "password_hash", memberNumber: "member_number", lifetimePoints: "lifetime_points", storeIds: "store_ids", createdAt: "created_at" };
  for (const [k, v] of Object.entries(u)) out[map[k] ?? k] = v ?? null;
  return out;
};

const orderRow = (o: Order) => ({
  id: o.id, number: o.number, status: o.status, store_id: o.storeId, customer_id: o.customer.id ?? null, customer_email: o.customer.email,
  pickup_at: o.pickupAt, total: o.totals.total, payment_intent_id: o.payment.intentId, data: o, created_at: o.createdAt, updated_at: o.updatedAt,
});

type GiftRow = { code: string; initial: number; balance: number; recipient_name: string; recipient_email: string; message: string | null; purchased_by: string | null; order_id: string | null; created_at: string };
const toGift = (r: GiftRow): GiftCard => ({ code: r.code, initial: r.initial, balance: r.balance, recipientName: r.recipient_name, recipientEmail: r.recipient_email, message: r.message ?? undefined, purchasedBy: r.purchased_by ?? undefined, orderId: r.order_id ?? undefined, createdAt: r.created_at });

/**
 * First run against an empty database: load the catalog and settings from
 * /lib/config and create the owner account from OWNER_EMAIL / OWNER_PASSWORD.
 */
let seeded: Promise<void> | null = null;
function ensureSeeded() {
  return (seeded ??= (async () => {
    const { count } = await db().from("products").select("id", { count: "exact", head: true });
    if ((count ?? 0) > 0) return;
    const { COFFEE, MERCH } = await import("../config/catalog");
    const { COMMERCE, PROMOTIONS, REWARDS, STORES, TIERS } = await import("../config/brand");
    const { hashPassword } = await import("./demo-repo");
    ok(await db().from("stores").upsert(STORES.map((s, i) => ({ ...storeRow(s), sort: i }))).select("id"));
    ok(await db().from("products").upsert([...COFFEE, ...MERCH].map((p, i) => productRow(p, i))).select("id"));
    ok(await db().from("merch_variants").upsert(MERCH.flatMap((m) => m.variants.map((v, i) => ({ ...v, product_id: m.id, sort: i })))).select("sku"));
    ok(await db().from("settings").upsert({ id: 1, data: { ...COMMERCE, lowStockThreshold: 4 } }).select("id"));
    ok(await db().from("tiers").upsert(TIERS.map((t) => ({ id: t.id, threshold: t.threshold, data: t }))).select("id"));
    ok(await db().from("rewards").upsert(REWARDS.map((r) => ({ id: r.id, points: r.points, value: r.value, active: r.active, data: r }))).select("id"));
    ok(await db().from("promotions").upsert(PROMOTIONS.map((p) => ({ code: p.code, active: p.active, data: p }))).select("code"));
    if (process.env.OWNER_EMAIL && process.env.OWNER_PASSWORD) {
      ok(await db().from("users").upsert({ id: "u-owner", email: process.env.OWNER_EMAIL, name: process.env.OWNER_NAME || "Owner", role: "owner", password_hash: hashPassword(process.env.OWNER_PASSWORD), member_number: "ATM 0000 0001" }).select("id"));
    }
  })().catch((e) => { seeded = null; throw e; }));
}

export const supabaseRepo: Repo = {
  async getCatalog() {
    await ensureSeeded();
    const rows = ok(await db().from("products").select("*, merch_variants(*)").order("sort")) as ProductRow[];
    const all = rows.map(toProduct);
    return { coffee: all.filter((p): p is CoffeeProduct => p.kind === "coffee"), merch: all.filter((p): p is MerchProduct => p.kind === "merch"), modifiers: MODIFIER_GROUPS };
  },
  async getStores() { await ensureSeeded(); return (ok(await db().from("stores").select("*").order("sort")) as StoreRow[]).map(toStore); },
  async getSettings() { return (ok(await db().from("settings").select("data").eq("id", 1).single()) as { data: Settings }).data; },
  async getTiers() { return (ok(await db().from("tiers").select("data").order("threshold")) as { data: Tier }[]).map((r) => r.data); },
  async getRewards() { return (ok(await db().from("rewards").select("data").order("points")) as { data: Reward }[]).map((r) => r.data); },
  async getPromotions() { return (ok(await db().from("promotions").select("data").order("code")) as { data: Promotion }[]).map((r) => r.data); },

  async updateProduct(id, patch) {
    const row = ok(await db().from("products").select("*, merch_variants(*)").eq("id", id).maybeSingle()) as ProductRow | null;
    if (!row) return null;
    const merged = { ...toProduct(row), ...patch } as CoffeeProduct | MerchProduct;
    const { sort: _sort, ...next } = productRow(merged);
    ok(await db().from("products").update({ ...next, updated_at: new Date().toISOString() }).eq("id", id).select("id"));
    return merged;
  },
  async setStock(sku, stock) {
    const rows = ok(await db().from("merch_variants").update({ stock: Math.max(0, Math.round(stock)) }).eq("sku", sku).select("sku")) as unknown[];
    return rows.length > 0;
  },
  async reserveStock(items) { return items.length === 0 ? true : !!ok(await db().rpc("reserve_stock", { items })); },
  async releaseStock(items) { if (items.length) ok(await db().rpc("release_stock", { items })); },
  async updateStore(id, patch) {
    const rows = ok(await db().from("stores").update(storeRow(patch)).eq("id", id).select("*")) as StoreRow[];
    return rows[0] ? toStore(rows[0]) : null;
  },
  async updateSettings(patch) {
    const next = { ...(await this.getSettings()), ...patch };
    ok(await db().from("settings").upsert({ id: 1, data: next }).select("id"));
    return next;
  },
  async upsertPromotion(promo) { ok(await db().from("promotions").upsert({ code: promo.code, active: promo.active, data: promo }).select("code")); },
  async deletePromotion(code) { ok(await db().from("promotions").delete().eq("code", code).select("code")); },
  async upsertReward(reward) { ok(await db().from("rewards").upsert({ id: reward.id, points: reward.points, value: reward.value, active: reward.active, data: reward }).select("id")); },
  async saveTiers(tiers) { ok(await db().from("tiers").upsert(tiers.map((t) => ({ id: t.id, threshold: t.threshold, data: t }))).select("id")); },

  async createOrder(order) { ok(await db().from("orders").insert(orderRow(order)).select("id")); },
  async getOrder(id) { return ((ok(await db().from("orders").select("data").eq("id", id).maybeSingle()) as { data: Order } | null)?.data) ?? null; },
  async getOrderByIntent(intentId) { return ((ok(await db().from("orders").select("data").eq("payment_intent_id", intentId).maybeSingle()) as { data: Order } | null)?.data) ?? null; },
  async saveOrder(order) { const { id, created_at: _c, ...row } = orderRow(order); ok(await db().from("orders").update(row).eq("id", id).select("id")); },
  async listOrders({ storeId, customerId, since, statuses, limit = 200 } = {}) {
    let q = db().from("orders").select("data").order("created_at", { ascending: false }).limit(limit);
    if (storeId) q = q.eq("store_id", storeId);
    if (customerId) q = q.eq("customer_id", customerId);
    if (since) q = q.gte("created_at", since);
    if (statuses) q = q.in("status", statuses);
    return (ok(await q) as { data: Order }[]).map((r) => r.data);
  },

  async getUser(id) { const r = ok(await db().from("users").select("*").eq("id", id).maybeSingle()) as UserRow | null; return r ? toUser(r) : null; },
  async getUserByEmail(email) { await ensureSeeded(); const r = ok(await db().from("users").select("*").ilike("email", email.replace(/[%_\\]/g, "\\$&")).maybeSingle()) as UserRow | null; return r ? toUser(r) : null; },
  async createUser(user) { ok(await db().from("users").insert(userRow(user)).select("id")); },
  async updateUser(id, patch) { const rows = ok(await db().from("users").update(userRow(patch)).eq("id", id).select("*")) as UserRow[]; return rows[0] ? toUser(rows[0]) : null; },
  async adjustPoints(id, delta, lifetimeDelta) { ok(await db().rpc("adjust_points", { user_id: id, delta, lifetime_delta: lifetimeDelta })); },
  async listUsers() { return (ok(await db().from("users").select("*").order("created_at")) as UserRow[]).map(toUser); },

  async createGiftCard(c) {
    ok(await db().from("gift_cards").insert({ code: c.code, initial: c.initial, balance: c.balance, recipient_name: c.recipientName, recipient_email: c.recipientEmail, message: c.message ?? null, purchased_by: c.purchasedBy ?? null, order_id: c.orderId ?? null, created_at: c.createdAt }).select("code"));
  },
  async getGiftCard(code) { const r = ok(await db().from("gift_cards").select("*").eq("code", code.toUpperCase().trim()).maybeSingle()) as GiftRow | null; return r ? toGift(r) : null; },
  async debitGiftCard(code, amount) { return !!ok(await db().rpc("debit_gift_card", { card_code: code, amount })); },
  async creditGiftCard(code, amount) { const c = await this.getGiftCard(code); if (c) ok(await db().from("gift_cards").update({ balance: c.balance + amount }).eq("code", code).select("code")); },
  async listGiftCards(email) {
    const e = `"${email.toLowerCase().replace(/["\\%_]/g, "")}"`;
    const rows = ok(await db().from("gift_cards").select("*").or(`recipient_email.ilike.${e},purchased_by.ilike.${e}`)) as GiftRow[];
    return rows.map(toGift);
  },
};
