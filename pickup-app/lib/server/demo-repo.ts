import "server-only";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { scryptSync, randomBytes } from "node:crypto";
import { COFFEE, MERCH, MODIFIER_GROUPS } from "../config/catalog";
import { COMMERCE, PROMOTIONS, REWARDS, STORES, TIERS } from "../config/brand";
import type { CoffeeProduct, GiftCard, MerchProduct, Order, Promotion, Reward, Settings, Store, StoredUser, Tier } from "../types";
import type { Repo } from "./repo";

interface Db {
  version: number;
  coffee: CoffeeProduct[];
  merch: MerchProduct[];
  stores: Store[];
  settings: Settings;
  tiers: Tier[];
  rewards: Reward[];
  promotions: Promotion[];
  users: StoredUser[];
  orders: Order[];
  giftCards: GiftCard[];
}

const DB_VERSION = 5;

export function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

/** Demo password for every seeded account. Shown on the sign-in screens in demo mode only. */
export const DEMO_PASSWORD = "atmosfera";

function seed(): Db {
  const now = new Date().toISOString();
  const user = (id: string, name: string, email: string, role: StoredUser["role"], points = 0, lifetime = 0): StoredUser => ({
    id, name, email, role, points, lifetimePoints: lifetime, memberNumber: `ATM ${String(1000 + Math.abs(hash(id)) % 9000)} ${String(1000 + Math.abs(hash(email)) % 9000)}`,
    createdAt: now, passwordHash: hashPassword(DEMO_PASSWORD, "demo" + id), birthday: role === "customer" ? "1994-03-18" : undefined,
  });
  return {
    version: DB_VERSION,
    coffee: structuredClone(COFFEE),
    merch: structuredClone(MERCH),
    stores: structuredClone(STORES),
    settings: { ...COMMERCE, lowStockThreshold: 4 },
    tiers: structuredClone(TIERS),
    rewards: structuredClone(REWARDS),
    promotions: structuredClone(PROMOTIONS),
    users: [
      user("u-sofia", "Sofía Marín", "sofia@atmosfera.cafe", "customer", 1180, 1840),
      user("u-owner", "Demo Owner", "owner@atmosfera.cafe", "owner"),
      user("u-manager", "Camila Ortega", "manager@atmosfera.cafe", "manager"),
      user("u-barista", "Mateo Ruiz", "barista@atmosfera.cafe", "barista"),
    ],
    orders: [],
    giftCards: [
      { code: "ATMO-GIFT-2500", initial: 2500, balance: 2500, recipientName: "Demo", recipientEmail: "demo@atmosfera.cafe", createdAt: now },
    ],
  };
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

function resolveFile() {
  const candidates = [process.env.ATMOSFERA_DATA_DIR, path.join(process.cwd(), ".data"), path.join(os.tmpdir(), "atmosfera-data")].filter(Boolean) as string[];
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return path.join(dir, "db.json");
    } catch { /* try next */ }
  }
  return null;
}

class Store_ {
  db: Db;
  file: string | null;
  timer: NodeJS.Timeout | null = null;
  constructor() {
    this.file = resolveFile();
    let loaded: Db | null = null;
    if (this.file && fs.existsSync(this.file)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.file, "utf8")) as Db;
        if (parsed.version === DB_VERSION) loaded = parsed;
      } catch { /* reseed */ }
    }
    this.db = loaded ?? seed();
    if (!loaded) this.flush();
  }
  save() {
    if (!this.file || this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, 150);
  }
  flush() {
    if (!this.file) return;
    try {
      const tmp = this.file + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(this.db));
      fs.renameSync(tmp, this.file);
    } catch { /* read-only filesystem: stay in memory */ }
  }
}

const g = globalThis as unknown as { __atmDemo?: Store_ };
const store = () => (g.__atmDemo ??= new Store_());
const clone = <T,>(v: T): T => structuredClone(v);

export const demoRepo: Repo = {
  async getCatalog() {
    const { coffee, merch } = store().db;
    return clone({ coffee, merch, modifiers: MODIFIER_GROUPS });
  },
  async getStores() { return clone(store().db.stores); },
  async getSettings() { return clone(store().db.settings); },
  async getTiers() { return clone(store().db.tiers); },
  async getRewards() { return clone(store().db.rewards); },
  async getPromotions() { return clone(store().db.promotions); },

  async updateProduct(id, patch) {
    const s = store();
    const p = [...s.db.coffee, ...s.db.merch].find((x) => x.id === id);
    if (!p) return null;
    Object.assign(p, patch);
    s.save();
    return clone(p);
  },
  async setStock(sku, stock) {
    const s = store();
    for (const m of s.db.merch) {
      const v = m.variants.find((x) => x.sku === sku);
      if (v) { v.stock = Math.max(0, Math.round(stock)); s.save(); return true; }
    }
    return false;
  },
  async reserveStock(items) {
    const s = store();
    const found = items.map((i) => ({ i, v: s.db.merch.flatMap((m) => m.variants).find((v) => v.sku === i.sku) }));
    if (found.some(({ i, v }) => !v || v.stock < i.quantity)) return false;
    for (const { i, v } of found) v!.stock -= i.quantity;
    s.save();
    return true;
  },
  async releaseStock(items) {
    const s = store();
    for (const i of items) {
      const v = s.db.merch.flatMap((m) => m.variants).find((x) => x.sku === i.sku);
      if (v) v.stock += i.quantity;
    }
    s.save();
  },
  async updateStore(id, patch) {
    const s = store();
    const st = s.db.stores.find((x) => x.id === id);
    if (!st) return null;
    Object.assign(st, patch);
    s.save();
    return clone(st);
  },
  async updateSettings(patch) {
    const s = store();
    Object.assign(s.db.settings, patch);
    s.save();
    return clone(s.db.settings);
  },
  async upsertPromotion(promo) {
    const s = store();
    const i = s.db.promotions.findIndex((p) => p.code === promo.code);
    if (i >= 0) s.db.promotions[i] = promo; else s.db.promotions.push(promo);
    s.save();
  },
  async deletePromotion(code) {
    const s = store();
    s.db.promotions = s.db.promotions.filter((p) => p.code !== code);
    s.save();
  },
  async upsertReward(reward) {
    const s = store();
    const i = s.db.rewards.findIndex((p) => p.id === reward.id);
    if (i >= 0) s.db.rewards[i] = reward; else s.db.rewards.push(reward);
    s.save();
  },
  async saveTiers(tiers) { const s = store(); s.db.tiers = tiers; s.save(); },

  async createOrder(order) { const s = store(); s.db.orders.push(clone(order)); s.save(); },
  async getOrder(id) { const o = store().db.orders.find((x) => x.id === id); return o ? clone(o) : null; },
  async getOrderByIntent(intentId) { const o = store().db.orders.find((x) => x.payment.intentId === intentId); return o ? clone(o) : null; },
  async saveOrder(order) {
    const s = store();
    const i = s.db.orders.findIndex((x) => x.id === order.id);
    if (i >= 0) s.db.orders[i] = clone(order);
    s.save();
  },
  async listOrders({ storeId, customerId, since, statuses, limit = 200 } = {}) {
    let list = store().db.orders;
    if (storeId) list = list.filter((o) => o.storeId === storeId);
    if (customerId) list = list.filter((o) => o.customer.id === customerId);
    if (since) list = list.filter((o) => o.createdAt >= since);
    if (statuses) list = list.filter((o) => statuses.includes(o.status));
    return clone([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit));
  },

  async getUser(id) { const u = store().db.users.find((x) => x.id === id); return u ? clone(u) : null; },
  async getUserByEmail(email) { const u = store().db.users.find((x) => x.email.toLowerCase() === email.toLowerCase()); return u ? clone(u) : null; },
  async createUser(user) { const s = store(); s.db.users.push(clone(user)); s.save(); },
  async updateUser(id, patch) {
    const s = store();
    const u = s.db.users.find((x) => x.id === id);
    if (!u) return null;
    Object.assign(u, patch);
    s.save();
    return clone(u);
  },
  async adjustPoints(id, delta, lifetimeDelta) {
    const s = store();
    const u = s.db.users.find((x) => x.id === id);
    if (!u) return;
    u.points = Math.max(0, u.points + delta);
    u.lifetimePoints = Math.max(0, u.lifetimePoints + lifetimeDelta);
    s.save();
  },
  async listUsers() { return clone(store().db.users); },

  async createGiftCard(card) { const s = store(); s.db.giftCards.push(clone(card)); s.save(); },
  async getGiftCard(code) { const c = store().db.giftCards.find((x) => x.code === code.toUpperCase().trim()); return c ? clone(c) : null; },
  async debitGiftCard(code, amount) {
    const s = store();
    const c = s.db.giftCards.find((x) => x.code === code);
    if (!c || c.balance < amount) return false;
    c.balance -= amount;
    s.save();
    return true;
  },
  async creditGiftCard(code, amount) {
    const s = store();
    const c = s.db.giftCards.find((x) => x.code === code);
    if (c) { c.balance += amount; s.save(); }
  },
  async listGiftCards(email) { return clone(store().db.giftCards.filter((c) => c.recipientEmail.toLowerCase() === email.toLowerCase() || c.purchasedBy?.toLowerCase() === email.toLowerCase())); },
};
