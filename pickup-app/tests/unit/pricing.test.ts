import { describe, expect, it } from "vitest";
import { COFFEE, MERCH, MODIFIER_GROUPS } from "@/lib/config/catalog";
import { COMMERCE, PROMOTIONS, REWARDS } from "@/lib/config/brand";
import { coffeeUnitPrice, computeTotals, defaultSelections, describeSelections, priceLine, PricingError, sanitizeSelections, visibleGroups, type Catalog } from "@/lib/pricing";
import type { CartLine } from "@/lib/types";

const catalog: Catalog = { coffee: structuredClone(COFFEE), merch: structuredClone(MERCH), modifiers: MODIFIER_GROUPS };
const latte = catalog.coffee.find((p) => p.slug === "atmosfera-latte")!;
const spanish = catalog.coffee.find((p) => p.slug === "spanish-latte")!;
const croissant = catalog.coffee.find((p) => p.slug === "butter-croissant")!;
const tee = catalog.merch.find((p) => p.slug === "heavyweight-oversized-tee")!;
const settings = COMMERCE;

describe("drink pricing", () => {
  it("prices the default latte at its base price", () => {
    expect(coffeeUnitPrice(latte, MODIFIER_GROUPS, defaultSelections(latte))).toBe(575);
  });

  it("adds oat milk immediately — the $6.50 example from the brief", () => {
    expect(coffeeUnitPrice(latte, MODIFIER_GROUPS, { ...defaultSelections(latte), milk: "oat" })).toBe(650);
  });

  it("sums size, milk and multiple extras", () => {
    const s = { ...defaultSelections(latte), size: "20", milk: "almond", extras: ["vanilla", "extra-shot"] };
    expect(coffeeUnitPrice(latte, MODIFIER_GROUPS, s)).toBe(575 + 125 + 75 + 75 + 100);
  });

  it("describes the daily ritual like the brief: 16 oz / Oat Milk / Double Shot", () => {
    const s = { ...defaultSelections(spanish), milk: "oat" };
    expect(describeSelections(spanish, MODIFIER_GROUPS, s, "en")).toEqual(expect.arrayContaining(["Iced", "16 oz", "Oat milk", "Double shot"]));
  });
});

describe("compatible options only", () => {
  it("hides ice level on hot drinks and shows it on iced ones", () => {
    expect(visibleGroups(latte, { temperature: "hot" })).not.toContain("ice");
    expect(visibleGroups(latte, { temperature: "iced" })).toContain("ice");
  });

  it("offers no customisation for bakery items", () => {
    expect(croissant.modifiers).toEqual([]);
    expect(sanitizeSelections(croissant, MODIFIER_GROUPS, { milk: "oat", size: "20" })).toEqual({});
  });

  it("drops options a product does not offer and never charges for them", () => {
    const flat = catalog.coffee.find((p) => p.slug === "flat-white")!;
    const clean = sanitizeSelections(flat, MODIFIER_GROUPS, { size: "20", milk: "unicorn", extras: ["vanilla", "gold-leaf"] });
    expect(clean.size).toBe("8"); // falls back to the default
    expect(clean.milk).toBe("whole");
    expect(clean.extras).toEqual(["vanilla"]);
  });

  it("does not charge for ice on a hot drink even if the client sends it", () => {
    const line: CartLine = { lineId: "a", kind: "coffee", productId: latte.id, selections: { ...defaultSelections(latte), temperature: "hot", ice: "extra" }, quantity: 1 };
    expect(priceLine(line, catalog).selections?.ice).toBeUndefined();
  });
});

describe("server-side line pricing", () => {
  it("ignores any price the client might send", () => {
    const line = { lineId: "a", kind: "coffee", productId: latte.id, selections: defaultSelections(latte), quantity: 2, unitPrice: 1, total: 1 } as unknown as CartLine;
    expect(priceLine(line, catalog).total).toBe(1150);
  });

  it("rejects unavailable products", () => {
    const c = structuredClone(catalog);
    c.coffee[0].available = false;
    expect(() => priceLine({ lineId: "a", kind: "coffee", productId: c.coffee[0].id, selections: {}, quantity: 1 }, c)).toThrow(PricingError);
  });

  it("rejects merchandise beyond available stock", () => {
    const sku = tee.variants.find((v) => v.stock === 0)!.sku;
    expect(() => priceLine({ lineId: "a", kind: "merch", productId: tee.id, sku, quantity: 1, fulfillment: "pickup" }, catalog)).toThrowError(/only 0 left/);
  });

  it("clamps quantity and gift card amounts", () => {
    const line: CartLine = { lineId: "a", kind: "coffee", productId: croissant.id, selections: {}, quantity: 999 };
    expect(priceLine(line, catalog).quantity).toBe(20);
    expect(() => priceLine({ lineId: "g", kind: "giftcard", amount: 1, recipientName: "A", recipientEmail: "a@b.co", quantity: 1 }, catalog)).toThrow(PricingError);
  });
});

describe("totals", () => {
  const coffeeLine = priceLine({ lineId: "c", kind: "coffee", productId: latte.id, selections: defaultSelections(latte), quantity: 2 }, catalog);
  const shipped = priceLine({ lineId: "m", kind: "merch", productId: tee.id, sku: tee.variants[0].sku, quantity: 1, fulfillment: "ship" }, catalog);
  const gift = priceLine({ lineId: "g", kind: "giftcard", amount: 2500, recipientName: "Ana", recipientEmail: "ana@example.com", quantity: 1 }, catalog);

  it("applies tax after discounts and tips only on coffee", () => {
    const t = computeTotals({ lines: [coffeeLine], promo: PROMOTIONS.find((p) => p.code === "RITUAL10"), tipPercent: 20, settings });
    expect(t.subtotal).toBe(1150);
    expect(t.discount).toBe(115);
    expect(t.tax).toBe(Math.round((1150 - 115) * settings.taxRate));
    expect(t.tip).toBe(230);
    expect(t.total).toBe(1150 - 115 + t.tax + 230);
  });

  it("charges shipping only when something ships, and waives it over the threshold", () => {
    expect(computeTotals({ lines: [coffeeLine], settings }).shipping).toBe(0);
    expect(computeTotals({ lines: [coffeeLine, shipped], settings }).shipping).toBe(settings.shippingFlat);
    expect(computeTotals({ lines: [{ ...shipped, total: settings.freeShippingOver }], settings }).shipping).toBe(0);
    expect(computeTotals({ lines: [shipped], freeShipping: true, settings }).shipping).toBe(0);
  });

  it("never taxes or discounts gift cards", () => {
    const t = computeTotals({ lines: [gift], promo: PROMOTIONS[0], settings });
    expect(t).toMatchObject({ subtotal: 2500, discount: 0, tax: 0, total: 2500 });
  });

  it("restricts a merch-only code to merchandise", () => {
    const atelier = PROMOTIONS.find((p) => p.code === "ATELIER")!;
    expect(computeTotals({ lines: [coffeeLine], promo: atelier, settings }).discount).toBe(0);
    expect(computeTotals({ lines: [coffeeLine, shipped], promo: atelier, settings }).discount).toBe(Math.round(shipped.total * 0.15));
  });

  it("caps a reward at the value of the coffee in the bag", () => {
    const drink = REWARDS.find((r) => r.id === "r-drink")!;
    const one = priceLine({ lineId: "c", kind: "coffee", productId: croissant.id, selections: {}, quantity: 1 }, catalog);
    expect(computeTotals({ lines: [one], reward: drink, settings }).rewards).toBe(450);
    expect(computeTotals({ lines: [one], reward: drink, settings }).total).toBe(0);
  });
});
