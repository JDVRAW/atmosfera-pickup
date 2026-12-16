/**
 * Pure pricing logic shared by client (instant display) and server (source of truth).
 * The server never trusts client totals: it re-prices every line from the catalog.
 */
import type {
  CartLine, CoffeeLine, CoffeeProduct, Localized, MerchProduct, ModifierGroup, ModifierGroupId, PricedLine, Promotion, Reward, Totals,
} from "./types";

export interface Catalog {
  coffee: CoffeeProduct[];
  merch: MerchProduct[];
  modifiers: Record<ModifierGroupId, ModifierGroup>;
}

export interface CommerceSettings {
  taxRate: number;
  serviceFee: number;
  shippingFlat: number;
  freeShippingOver: number;
  pointsPerDollar: number;
}

export function formatMoney(cents: number, locale = "en") {
  const sign = cents < 0 ? "−" : "";
  return `${sign}$${(Math.abs(cents) / 100).toLocaleString(locale === "es" ? "es-MX" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Options a product actually offers for a group (after `allowedOptions`). */
export function optionsFor(product: CoffeeProduct, group: ModifierGroup) {
  const allowed = product.allowedOptions?.[group.id];
  return allowed ? group.options.filter((o) => allowed.includes(o.id)) : group.options;
}

/** Groups to show given the current selections (ice only applies to iced drinks). */
export function visibleGroups(product: CoffeeProduct, selections: CoffeeLine["selections"]): ModifierGroupId[] {
  return product.modifiers.filter((g) => {
    if (g !== "ice") return true;
    if (!product.modifiers.includes("temperature")) return true; // always-iced drink
    return selections.temperature === "iced";
  });
}

export function defaultSelections(product: CoffeeProduct): CoffeeLine["selections"] {
  const out: CoffeeLine["selections"] = {};
  for (const g of product.modifiers) {
    if (g === "extras") out.extras = [];
    else if (product.defaults[g]) out[g] = product.defaults[g];
  }
  return out;
}

/** Drops anything the product does not offer. Returns a clean selection map. */
export function sanitizeSelections(product: CoffeeProduct, modifiers: Catalog["modifiers"], raw: CoffeeLine["selections"]): CoffeeLine["selections"] {
  const clean = defaultSelections(product);
  for (const g of product.modifiers) {
    const group = modifiers[g];
    const valid = new Set(optionsFor(product, group).map((o) => o.id));
    const v = raw?.[g];
    if (group.type === "multi") {
      clean[g] = Array.isArray(v) ? [...new Set(v.filter((x) => valid.has(x)))] : [];
    } else if (typeof v === "string" && valid.has(v)) {
      clean[g] = v;
    }
  }
  if (!visibleGroups(product, clean).includes("ice")) delete clean.ice;
  return clean;
}

export function coffeeUnitPrice(product: CoffeeProduct, modifiers: Catalog["modifiers"], selections: CoffeeLine["selections"]) {
  let price = product.price;
  for (const g of visibleGroups(product, selections)) {
    const v = selections[g];
    const ids = Array.isArray(v) ? v : v ? [v] : [];
    for (const id of ids) price += modifiers[g].options.find((o) => o.id === id)?.price ?? 0;
  }
  return Math.max(0, price);
}

/** Human summary such as "Iced · 16 oz · Oat · Double". */
export function describeSelections(product: CoffeeProduct, modifiers: Catalog["modifiers"], selections: CoffeeLine["selections"], locale: "en" | "es"): string[] {
  const out: string[] = [];
  for (const g of visibleGroups(product, selections)) {
    const v = selections[g];
    const ids = Array.isArray(v) ? v : v ? [v] : [];
    for (const id of ids) {
      const opt = modifiers[g].options.find((o) => o.id === id);
      if (!opt) continue;
      if (g === "sweetness") out.push(id === "0" ? opt.label[locale] : `${opt.label[locale]} ${locale === "es" ? "dulce" : "sweet"}`);
      else if (g === "ice") { if (id !== "regular") out.push(`${opt.label[locale]} ${locale === "es" ? "hielo" : "ice"}`); }
      else if (g === "milk") out.push(locale === "es" ? `Leche ${opt.label.es.toLowerCase()}` : `${opt.label.en} milk`);
      else if (g === "espresso") out.push(id === "decaf" ? opt.label[locale] : locale === "es" ? `Shot ${opt.label.es.toLowerCase()}` : `${opt.label.en} shot`);
      else out.push(opt.label[locale]);
    }
  }
  return out;
}

export class PricingError extends Error {
  constructor(public code: "unknown_product" | "unavailable" | "out_of_stock" | "invalid", public lineId: string, message: string) {
    super(message);
  }
}

export function priceLine(line: CartLine, catalog: Catalog, locale: "en" | "es" = "en"): PricedLine {
  if (line.kind === "coffee") {
    const p = catalog.coffee.find((x) => x.id === line.productId);
    if (!p) throw new PricingError("unknown_product", line.lineId, "Product no longer exists");
    if (!p.available) throw new PricingError("unavailable", line.lineId, `${p.name.en} is unavailable`);
    const selections = sanitizeSelections(p, catalog.modifiers, line.selections);
    const unit = coffeeUnitPrice(p, catalog.modifiers, selections);
    const qty = clampQty(line.quantity);
    return {
      lineId: line.lineId, kind: "coffee", productId: p.id, name: p.name,
      detail: describeSelections(p, catalog.modifiers, selections, locale),
      unitPrice: unit, quantity: qty, total: unit * qty, fulfillment: "pickup",
      selections, instructions: line.instructions?.slice(0, 140) || undefined,
    };
  }
  if (line.kind === "merch") {
    const p = catalog.merch.find((x) => x.id === line.productId);
    if (!p) throw new PricingError("unknown_product", line.lineId, "Product no longer exists");
    const v = p.variants.find((x) => x.sku === line.sku);
    if (!p.available || !v) throw new PricingError("unavailable", line.lineId, `${p.name.en} is unavailable`);
    const qty = clampQty(line.quantity);
    if (v.stock < qty) throw new PricingError("out_of_stock", line.lineId, `${p.name.en} (${v.size}) has only ${v.stock} left`);
    const color = p.colors.find((c) => c.id === v.color)?.label[locale] ?? v.color;
    return {
      lineId: line.lineId, kind: "merch", productId: p.id, name: p.name, detail: [color, v.size].filter((x, i, a) => a.indexOf(x) === i),
      unitPrice: p.price, quantity: qty, total: p.price * qty, fulfillment: line.fulfillment === "ship" ? "ship" : "pickup", sku: v.sku,
    };
  }
  const amount = Math.round(line.amount);
  if (!(amount >= 500 && amount <= 50000)) throw new PricingError("invalid", line.lineId, "Invalid gift card amount");
  const name: Localized = { en: "Digital gift card", es: "Tarjeta de regalo digital" };
  return {
    lineId: line.lineId, kind: "giftcard", name, detail: [`${locale === "es" ? "Para" : "For"} ${line.recipientName}`, line.recipientEmail],
    unitPrice: amount, quantity: 1, total: amount, fulfillment: "digital",
  };
}

const clampQty = (q: number) => Math.min(20, Math.max(1, Math.round(q || 1)));

export interface TotalsInput {
  lines: PricedLine[];
  promo?: Promotion | null;
  reward?: Reward | null;
  tipPercent?: number;
  tipCustom?: number;
  freeShipping?: boolean;
  settings: CommerceSettings;
}

export function promoDiscount(lines: PricedLine[], promo?: Promotion | null) {
  if (!promo || !promo.active) return 0;
  const base = lines.filter((l) => l.kind !== "giftcard" && (promo.appliesTo === "all" || l.kind === promo.appliesTo)).reduce((s, l) => s + l.total, 0);
  if (base < promo.minSubtotal || base === 0) return 0;
  return promo.type === "percent" ? Math.round((base * promo.value) / 100) : Math.min(base, promo.value);
}

export function computeTotals({ lines, promo, reward, tipPercent = 0, tipCustom, freeShipping, settings }: TotalsInput): Totals {
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const goods = lines.filter((l) => l.kind !== "giftcard").reduce((s, l) => s + l.total, 0);
  const discount = promoDiscount(lines, promo);
  const coffeeTotal = lines.filter((l) => l.kind === "coffee").reduce((s, l) => s + l.total, 0);
  const rewards = reward ? Math.min(reward.value, Math.max(0, (reward.id === "r-beans" ? goods : coffeeTotal) - discount)) : 0;
  const shippable = lines.filter((l) => l.fulfillment === "ship").reduce((s, l) => s + l.total, 0);
  const shipping = shippable === 0 ? 0 : freeShipping || shippable >= settings.freeShippingOver ? 0 : settings.shippingFlat;
  const taxable = Math.max(0, goods - discount - rewards);
  const tax = Math.round(taxable * settings.taxRate);
  const serviceFee = goods > 0 ? settings.serviceFee : 0;
  const tipBase = Math.max(0, coffeeTotal - rewards);
  const tip = tipCustom != null ? Math.max(0, Math.min(10000, Math.round(tipCustom))) : Math.round((tipBase * Math.max(0, Math.min(30, tipPercent))) / 100);
  const total = Math.max(0, subtotal - discount - rewards + shipping + serviceFee + tax + tip);
  return { subtotal, discount, rewards, shipping, serviceFee, tax, tip, total };
}

export function pointsFor(totals: Totals, settings: CommerceSettings, multiplier = 1) {
  const spend = Math.max(0, totals.subtotal - totals.discount - totals.rewards);
  return Math.floor((spend / 100) * settings.pointsPerDollar * multiplier);
}
