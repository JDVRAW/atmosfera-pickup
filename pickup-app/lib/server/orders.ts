import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import Stripe from "stripe";
import type { CartLine, GiftCard, Locale, Order, OrderStatus, PricedLine, Promotion, Reward, ShippingAddress, StoredUser, Tier, Totals } from "../types";
import { computeTotals, pointsFor, priceLine, PricingError } from "../pricing";
import { buildSlots, firstAvailable, prepMinutes, storeStatus, type Slot } from "../pickup";
import { HttpError, newId } from "./auth";
import { env, useStripe } from "./env";
import { emitOrder } from "./events";
import { repo } from "./repo";

export interface QuoteInput {
  lines: CartLine[];
  storeId: string;
  pickup?: { asap: boolean; at?: string };
  promoCode?: string;
  rewardId?: string;
  tipPercent?: number;
  tipCustom?: number;
  giftCardCode?: string;
  locale?: Locale;
}

export interface Quote {
  lines: PricedLine[];
  issues: { lineId: string; code: string; message: string }[];
  totals: Totals;
  /** Amount covered by a gift card, and what is left to charge. */
  giftCard?: { code: string; applied: number; balance: number };
  due: number;
  promo?: { code: string; description: Promotion["description"]; discount: number };
  promoError?: string;
  reward?: Reward;
  rewardError?: string;
  hasPickup: boolean;
  needsShipping: boolean;
  prepMinutes: number;
  slots: Slot[];
  pickupAt?: string;
  store: { id: string; open: boolean; acceptingOrders: boolean; opensAt?: string; closesAt?: string };
  points: number;
}

export function tierFor(tiers: Tier[], lifetimePoints: number) {
  return [...tiers].sort((a, b) => b.threshold - a.threshold).find((t) => lifetimePoints >= t.threshold) ?? tiers[0];
}

const slotKey = (iso: string, slotMinutes: number) => {
  const ms = slotMinutes * 60_000;
  return new Date(Math.floor(new Date(iso).getTime() / ms) * ms).toISOString();
};

const drinkCount = (lines: PricedLine[]) => lines.filter((l) => l.kind === "coffee").reduce((s, l) => s + l.quantity, 0);

async function slotLoad(storeId: string, slotMinutes: number) {
  const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const orders = await repo().listOrders({ storeId, since, statuses: ["pending_payment", "received", "preparing"], limit: 500 });
  const load: Record<string, number> = {};
  let queue = 0;
  for (const o of orders) {
    if (!o.hasPickup) continue;
    // Unpaid orders only hold their slot for ten minutes.
    if (o.status === "pending_payment" && Date.now() - new Date(o.createdAt).getTime() > 10 * 60_000) continue;
    const k = slotKey(o.pickupAt, slotMinutes);
    load[k] = (load[k] ?? 0) + Math.max(1, drinkCount(o.lines));
    if (o.status !== "pending_payment") queue += drinkCount(o.lines);
  }
  return { load, queue };
}

export async function quote(input: QuoteInput, user: StoredUser | null): Promise<Quote> {
  const r = repo();
  const [catalog, settings, stores, promotions, rewards, tiers] = await Promise.all([r.getCatalog(), r.getSettings(), r.getStores(), r.getPromotions(), r.getRewards(), r.getTiers()]);
  const locale = input.locale === "es" ? "es" : "en";
  const store = stores.find((s) => s.id === input.storeId) ?? stores[0];
  if (!Array.isArray(input.lines)) throw new HttpError(400, "Invalid bag");

  const lines: PricedLine[] = [];
  const issues: Quote["issues"] = [];
  for (const line of input.lines.slice(0, 40)) {
    try { lines.push(priceLine(line, catalog, locale)); }
    catch (e) {
      if (e instanceof PricingError) issues.push({ lineId: e.lineId, code: e.code, message: e.message });
      else throw e;
    }
  }
  // The same variant split across lines must still fit in stock.
  const bySku = new Map<string, number>();
  for (const l of lines) if (l.sku) bySku.set(l.sku, (bySku.get(l.sku) ?? 0) + l.quantity);
  for (const [sku, qty] of bySku) {
    const v = catalog.merch.flatMap((m) => m.variants).find((x) => x.sku === sku);
    if (v && v.stock < qty) {
      const l = lines.find((x) => x.sku === sku)!;
      if (!issues.some((i) => i.lineId === l.lineId)) issues.push({ lineId: l.lineId, code: "out_of_stock", message: `Only ${v.stock} left` });
    }
  }

  // Members-only collections need Inner Circle or Black.
  const memberTier = user ? tierFor(tiers, user.lifetimePoints) : null;
  for (const l of [...lines]) {
    const m = l.kind === "merch" ? catalog.merch.find((x) => x.id === l.productId) : null;
    if (m?.membersOnly && (!memberTier || memberTier.id === "member")) {
      issues.push({ lineId: l.lineId, code: "members_only", message: `${m.name.en} is reserved for Inner Circle and Black members` });
      lines.splice(lines.indexOf(l), 1);
    }
  }

  let promo: Promotion | undefined, promoError: string | undefined;
  if (input.promoCode?.trim()) {
    promo = promotions.find((p) => p.code === input.promoCode!.trim().toUpperCase() && p.active);
    if (!promo) promoError = "invalid";
  }
  let reward: Reward | undefined, rewardError: string | undefined;
  if (input.rewardId) {
    const found = rewards.find((x) => x.id === input.rewardId && x.active);
    if (!found) rewardError = "invalid";
    else if (!user) rewardError = "signin";
    else if (user.points < found.points) rewardError = "points";
    else reward = found;
  }
  const tier = user ? tierFor(tiers, user.lifetimePoints) : tiers[0];
  const totals = computeTotals({ lines, promo, reward, tipPercent: input.tipPercent, tipCustom: input.tipCustom, freeShipping: tier.id === "black", settings });
  const promoApplied = promo && totals.discount > 0;
  if (promo && !promoApplied) promoError = "minimum";

  let giftCard: Quote["giftCard"];
  if (input.giftCardCode?.trim()) {
    const card = await r.getGiftCard(input.giftCardCode);
    if (card && card.balance > 0) giftCard = { code: card.code, applied: Math.min(card.balance, totals.total), balance: card.balance };
  }

  const hasPickup = lines.some((l) => l.fulfillment === "pickup");
  const needsShipping = lines.some((l) => l.fulfillment === "ship");
  const { load, queue } = await slotLoad(store.id, settings.slotMinutes);
  const itemPrep = lines.filter((l) => l.kind === "coffee").flatMap((l) => {
    const p = catalog.coffee.find((c) => c.id === l.productId);
    return Array(l.quantity).fill(p?.prepMinutes ?? 3) as number[];
  });
  const prep = prepMinutes(store, itemPrep, queue);
  const slots = buildSlots({ store, prep, load, items: drinkCount(lines), slotMinutes: settings.slotMinutes, windowHours: settings.scheduleWindowHours });
  let pickupAt: string | undefined;
  if (hasPickup) {
    if (input.pickup && !input.pickup.asap && input.pickup.at) pickupAt = slots.find((s) => s.at === input.pickup!.at && s.available)?.at;
    pickupAt ??= firstAvailable(slots)?.at;
  }
  const status = storeStatus(store);
  return {
    lines, issues, totals, giftCard, due: totals.total - (giftCard?.applied ?? 0),
    promo: promoApplied ? { code: promo!.code, description: promo!.description, discount: totals.discount } : undefined, promoError,
    reward, rewardError, hasPickup, needsShipping, prepMinutes: prep, slots, pickupAt,
    store: { id: store.id, open: status.open, acceptingOrders: store.acceptingOrders, opensAt: status.opensAt, closesAt: status.closesAt },
    points: user ? pointsFor(totals, settings, tier.multiplier) : pointsFor(totals, settings, 1),
  };
}

export interface CheckoutInput extends QuoteInput {
  customer: { name: string; email: string; phone?: string };
  shipping?: ShippingAddress;
  paymentMethod: "apple_pay" | "google_pay" | "card" | "gift_card";
  /** The total the customer saw. If the server total differs, checkout is rejected so they can review. */
  expectedTotal: number;
}

let stripeClient: Stripe | null = null;
export const stripe = () => (stripeClient ??= new Stripe(env.stripeSecret));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function checkout(input: CheckoutInput, user: StoredUser | null) {
  const q = await quote(input, user);
  if (q.lines.length === 0) throw new HttpError(400, "Your bag is empty", "empty");
  if (q.issues.length) throw new HttpError(409, "Some items changed", "issues", { issues: q.issues });
  if (q.promoError || q.rewardError) throw new HttpError(409, "A discount could not be applied", "discount", { promoError: q.promoError, rewardError: q.rewardError });
  const name = String(input.customer?.name ?? "").trim().slice(0, 80);
  const email = String(input.customer?.email ?? "").trim().toLowerCase().slice(0, 120);
  if (name.length < 2) throw new HttpError(400, "Enter your name", "name");
  if (!EMAIL.test(email)) throw new HttpError(400, "Enter a valid email", "email");
  if (q.hasPickup) {
    if (!q.store.acceptingOrders) throw new HttpError(409, "This store is not accepting orders right now", "store_closed");
    if (!q.pickupAt) throw new HttpError(409, "No pickup times are available", "no_slots");
    if (input.pickup && !input.pickup.asap && input.pickup.at !== q.pickupAt) throw new HttpError(409, "That pickup time was just taken", "slot_taken", { pickupAt: q.pickupAt });
  }
  let shipping: ShippingAddress | undefined;
  if (q.needsShipping) {
    const s = input.shipping;
    const f = (v?: string, max = 120) => String(v ?? "").trim().slice(0, max);
    shipping = { name: f(s?.name) || name, line1: f(s?.line1), line2: f(s?.line2) || undefined, city: f(s?.city, 80), region: f(s?.region, 80), postal: f(s?.postal, 20), country: f(s?.country, 60) || "MX" };
    if (!shipping.line1 || !shipping.city || !shipping.postal) throw new HttpError(400, "Enter a shipping address", "shipping");
  }
  if (q.totals.total !== input.expectedTotal) throw new HttpError(409, "Prices were updated", "total_changed", { totals: q.totals });
  if (input.paymentMethod === "gift_card" && q.due > 0) throw new HttpError(402, "The gift card does not cover the full amount", "gift_card_short");

  const now = new Date().toISOString();
  const id = newId("ord");
  const order: Order = {
    id,
    number: `A-${randomInt(1000, 9999)}`,
    createdAt: now,
    updatedAt: now,
    status: "pending_payment",
    storeId: q.store.id,
    pickupAt: q.pickupAt ?? now,
    asap: !input.pickup || input.pickup.asap,
    customer: { id: user?.id, name, email, phone: input.customer.phone?.trim().slice(0, 30) || undefined, guest: !user },
    lines: q.lines,
    totals: q.totals,
    shipping,
    promoCode: q.promo?.code,
    rewardId: q.reward?.id,
    payment: { provider: useStripe() ? "stripe" : "sandbox", intentId: "", method: input.paymentMethod, status: "requires_payment" },
    pickupCode: randomBytes(4).toString("hex").toUpperCase(),
    giftCardApplied: q.giftCard && q.giftCard.applied > 0 ? { code: q.giftCard.code, amount: q.giftCard.applied } : undefined,
    hasPickup: q.hasPickup,
    locale: input.locale === "es" ? "es" : "en",
    history: [{ status: "pending_payment", at: now }],
    pointsEarned: user ? q.points : 0,
  };

  if (q.due === 0) {
    order.payment.intentId = `gc_${id}`;
    await repo().createOrder(order);
    await markPaid(order.id, "gift_card");
    return { orderId: id, paid: true as const };
  }
  if (useStripe()) {
    const intent = await stripe().paymentIntents.create({
      amount: q.due,
      currency: (await repo().getSettings()).currency.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      receipt_email: email,
      metadata: { orderId: id, orderNumber: order.number },
    });
    order.payment.intentId = intent.id;
    await repo().createOrder(order);
    return { orderId: id, paid: false as const, provider: "stripe" as const, clientSecret: intent.client_secret!, due: q.due };
  }
  order.payment.intentId = `sbx_${randomBytes(9).toString("hex")}`;
  await repo().createOrder(order);
  return { orderId: id, paid: false as const, provider: "sandbox" as const, due: q.due };
}

const skuItems = (o: Order) => o.lines.filter((l) => l.sku).map((l) => ({ sku: l.sku!, quantity: l.quantity }));

/** Called only after payment has been verified server-side. Idempotent. */
export async function markPaid(orderId: string, method?: string) {
  const r = repo();
  const order = await r.getOrder(orderId);
  if (!order) throw new HttpError(404, "Order not found");
  if (order.status !== "pending_payment") return order;

  if (!(await r.reserveStock(skuItems(order)))) {
    order.status = "cancelled";
    order.payment.status = "failed";
    order.history.push({ status: "cancelled", at: new Date().toISOString(), by: "system: out of stock" });
    await r.saveOrder(order);
    throw new HttpError(409, "An item sold out before payment completed. You were not charged.", "out_of_stock");
  }
  if (order.giftCardApplied && !(await r.debitGiftCard(order.giftCardApplied.code, order.giftCardApplied.amount))) {
    await r.releaseStock(skuItems(order));
    throw new HttpError(409, "The gift card balance changed", "gift_card_short");
  }
  if (order.customer.id) {
    const rewards = await r.getRewards();
    const cost = order.rewardId ? rewards.find((x) => x.id === order.rewardId)?.points ?? 0 : 0;
    await r.adjustPoints(order.customer.id, order.pointsEarned - cost, order.pointsEarned);
  }
  const now = new Date().toISOString();
  for (const l of order.lines.filter((x) => x.kind === "giftcard")) {
    const card: GiftCard = {
      code: `ATMO-${randomBytes(2).toString("hex")}-${randomBytes(2).toString("hex")}`.toUpperCase(),
      initial: l.total, balance: l.total, recipientName: l.detail[0]?.replace(/^(For|Para) /, "") ?? "", recipientEmail: l.detail[1] ?? order.customer.email,
      purchasedBy: order.customer.email, orderId: order.id, createdAt: now,
    };
    await r.createGiftCard(card);
    l.detail = [...l.detail, card.code];
  }
  order.status = "received";
  order.payment.status = "succeeded";
  if (method) order.payment.method = method;
  order.updatedAt = now;
  order.history.push({ status: "received", at: now });
  // Digital-only orders (gift cards) need no staff action: they are complete once delivered.
  if (order.lines.every((l) => l.fulfillment === "digital")) {
    order.status = "completed";
    order.history.push({ status: "completed", at: now, by: "system" });
  }
  await r.saveOrder(order);
  emitOrder(order.id, order.storeId);
  return order;
}

const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  received: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed"],
};

/** Staff action. Status only ever moves because a person at the bar moved it. */
export async function advance(orderId: string, to: OrderStatus, staff: StoredUser) {
  const r = repo();
  const order = await r.getOrder(orderId);
  if (!order) throw new HttpError(404, "Order not found");
  // Shipping-only orders have no bar stages: staff mark them fulfilled in one step.
  const allowed = !order.hasPickup && order.status === "received" ? ["completed", "cancelled"] : NEXT[order.status] ?? [];
  if (!allowed.includes(to)) throw new HttpError(409, `Cannot move an order from ${order.status} to ${to}`);
  if (to === "cancelled") return refund(orderId, staff, "cancelled");
  const now = new Date().toISOString();
  order.status = to;
  order.updatedAt = now;
  order.history.push({ status: to, at: now, by: staff.name });
  await r.saveOrder(order);
  emitOrder(order.id, order.storeId);
  return order;
}

export async function refund(orderId: string, staff: StoredUser, finalStatus: "refunded" | "cancelled" = "refunded") {
  const r = repo();
  const order = await r.getOrder(orderId);
  if (!order) throw new HttpError(404, "Order not found");
  if (order.payment.status !== "succeeded") throw new HttpError(409, "This order has no captured payment to refund");
  if (order.payment.provider === "stripe" && order.payment.intentId.startsWith("pi_")) {
    await stripe().refunds.create({ payment_intent: order.payment.intentId });
  }
  if (order.giftCardApplied) await r.creditGiftCard(order.giftCardApplied.code, order.giftCardApplied.amount);
  await r.releaseStock(skuItems(order));
  if (order.customer.id) {
    const rewards = await r.getRewards();
    const cost = order.rewardId ? rewards.find((x) => x.id === order.rewardId)?.points ?? 0 : 0;
    await r.adjustPoints(order.customer.id, cost - order.pointsEarned, -order.pointsEarned);
  }
  const now = new Date().toISOString();
  order.status = finalStatus;
  order.payment.status = "refunded";
  order.updatedAt = now;
  order.history.push({ status: finalStatus, at: now, by: staff.name });
  await r.saveOrder(order);
  emitOrder(order.id, order.storeId);
  return order;
}

/** Confirms a Stripe payment by asking Stripe directly — never trusting the browser. */
export async function verifyStripePayment(orderId: string) {
  const order = await repo().getOrder(orderId);
  if (!order) throw new HttpError(404, "Order not found");
  if (order.status !== "pending_payment") return order;
  const intent = await stripe().paymentIntents.retrieve(order.payment.intentId);
  const due = order.totals.total - (order.giftCardApplied?.amount ?? 0);
  if (intent.status !== "succeeded" || intent.amount_received < due) throw new HttpError(402, "Payment has not completed", "payment_incomplete");
  return markPaid(order.id, intent.payment_method_types?.[0]);
}

/** What a customer (or anyone holding the unguessable order id) may see. */
export function publicOrder(o: Order) {
  const { payment, ...rest } = o;
  return { ...rest, payment: { method: payment.method, status: payment.status, provider: payment.provider } };
}
