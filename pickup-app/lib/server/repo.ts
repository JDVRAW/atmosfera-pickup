import "server-only";
import type { CoffeeProduct, GiftCard, MerchProduct, Order, OrderStatus, Promotion, Reward, Settings, Store, StoredUser, Tier } from "../types";
import type { Catalog } from "../pricing";
import { useSupabase } from "./env";
import { demoRepo } from "./demo-repo";
import { supabaseRepo } from "./supabase-repo";

/**
 * Data access boundary. Two implementations:
 *  - demoRepo      file-backed store seeded from /lib/config (no credentials needed)
 *  - supabaseRepo  PostgreSQL via Supabase (enabled when env vars are present)
 */
export interface Repo {
  getCatalog(): Promise<Catalog>;
  getStores(): Promise<Store[]>;
  getSettings(): Promise<Settings>;
  getTiers(): Promise<Tier[]>;
  getRewards(): Promise<Reward[]>;
  getPromotions(): Promise<Promotion[]>;

  updateProduct(id: string, patch: Partial<CoffeeProduct> | Partial<MerchProduct>): Promise<CoffeeProduct | MerchProduct | null>;
  setStock(sku: string, stock: number): Promise<boolean>;
  /** Atomically decrements stock for every item, or changes nothing and returns false. */
  reserveStock(items: { sku: string; quantity: number }[]): Promise<boolean>;
  releaseStock(items: { sku: string; quantity: number }[]): Promise<void>;
  updateStore(id: string, patch: Partial<Store>): Promise<Store | null>;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
  upsertPromotion(promo: Promotion): Promise<void>;
  deletePromotion(code: string): Promise<void>;
  upsertReward(reward: Reward): Promise<void>;
  saveTiers(tiers: Tier[]): Promise<void>;

  createOrder(order: Order): Promise<void>;
  getOrder(id: string): Promise<Order | null>;
  getOrderByIntent(intentId: string): Promise<Order | null>;
  saveOrder(order: Order): Promise<void>;
  listOrders(filter?: { storeId?: string; customerId?: string; since?: string; statuses?: OrderStatus[]; limit?: number }): Promise<Order[]>;

  getUser(id: string): Promise<StoredUser | null>;
  getUserByEmail(email: string): Promise<StoredUser | null>;
  createUser(user: StoredUser): Promise<void>;
  updateUser(id: string, patch: Partial<StoredUser>): Promise<StoredUser | null>;
  adjustPoints(id: string, delta: number, lifetimeDelta: number): Promise<void>;
  listUsers(): Promise<StoredUser[]>;

  createGiftCard(card: GiftCard): Promise<void>;
  getGiftCard(code: string): Promise<GiftCard | null>;
  debitGiftCard(code: string, amount: number): Promise<boolean>;
  creditGiftCard(code: string, amount: number): Promise<void>;
  listGiftCards(email: string): Promise<GiftCard[]>;
}

export const repo = (): Repo => (useSupabase() ? supabaseRepo : demoRepo);
