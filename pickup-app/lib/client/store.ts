"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine, CoffeeLine, Locale, ShippingAddress } from "../types";

export interface SavedRecipe {
  id: string;
  name: string;
  productId: string;
  selections: CoffeeLine["selections"];
}

interface State {
  lines: CartLine[];
  favorites: string[];
  /** The customer's saved "daily ritual". */
  ritual: SavedRecipe | null;
  recipes: SavedRecipe[];
  locale: Locale;
  theme: "light" | "dark" | "system";
  storeId: string;
  pickup: { asap: boolean; at?: string };
  guest: { name: string; email: string; phone: string };
  addresses: (ShippingAddress & { id: string })[];
  notifications: { orderUpdates: boolean; offers: boolean; journal: boolean };
  /** Orders placed on this device (lets guests track and reorder). */
  orderIds: string[];
  activeOrderId: string | null;
  tipPercent: number;
  preferredPayment: "apple_pay" | "google_pay" | "card";
  seenSplash: boolean;

  addLine: (line: CartLine) => void;
  updateLine: (lineId: string, patch: Partial<CartLine>) => void;
  removeLine: (lineId: string) => void;
  setLines: (lines: CartLine[]) => void;
  clearBag: () => void;
  toggleFavorite: (productId: string) => void;
  setRitual: (r: SavedRecipe | null) => void;
  saveRecipe: (r: SavedRecipe) => void;
  removeRecipe: (id: string) => void;
  set: (patch: Partial<State>) => void;
  addOrder: (id: string) => void;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const sameCoffee = (a: CartLine, b: CartLine) =>
  a.kind === "coffee" && b.kind === "coffee" && a.productId === b.productId && (a.instructions ?? "") === (b.instructions ?? "") &&
  JSON.stringify(normalize(a.selections)) === JSON.stringify(normalize(b.selections));
const normalize = (s: CoffeeLine["selections"]) => Object.fromEntries(Object.entries(s).sort().map(([k, v]) => [k, Array.isArray(v) ? [...v].sort() : v]));

export const useStore = create<State>()(
  persist(
    (set) => ({
      lines: [],
      favorites: [],
      ritual: null,
      recipes: [],
      // First launch follows the device language; the choice in Profile is remembered after that.
      locale: typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("es") ? "es" : "en",
      theme: "system",
      storeId: "roma",
      pickup: { asap: true },
      guest: { name: "", email: "", phone: "" },
      addresses: [],
      notifications: { orderUpdates: true, offers: false, journal: false },
      orderIds: [],
      activeOrderId: null,
      tipPercent: 0,
      preferredPayment: "card",
      seenSplash: false,

      addLine: (line) =>
        set((s) => {
          const match = s.lines.find((l) => sameCoffee(l, line) || (l.kind === "merch" && line.kind === "merch" && l.sku === line.sku && l.fulfillment === line.fulfillment));
          if (match && match.kind !== "giftcard") {
            return { lines: s.lines.map((l) => (l.lineId === match.lineId ? ({ ...l, quantity: Math.min(20, l.quantity + line.quantity) } as CartLine) : l)) };
          }
          return { lines: [...s.lines, line] };
        }),
      updateLine: (lineId, patch) => set((s) => ({ lines: s.lines.map((l) => (l.lineId === lineId ? ({ ...l, ...patch } as CartLine) : l)) })),
      removeLine: (lineId) => set((s) => ({ lines: s.lines.filter((l) => l.lineId !== lineId) })),
      setLines: (lines) => set({ lines }),
      clearBag: () => set({ lines: [] }),
      toggleFavorite: (id) => set((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [...s.favorites, id] })),
      setRitual: (ritual) => set({ ritual }),
      saveRecipe: (r) => set((s) => ({ recipes: [r, ...s.recipes.filter((x) => x.id !== r.id)].slice(0, 12) })),
      removeRecipe: (id) => set((s) => ({ recipes: s.recipes.filter((x) => x.id !== id) })),
      set: (patch) => set(patch),
      addOrder: (id) => set((s) => ({ orderIds: [id, ...s.orderIds.filter((x) => x !== id)].slice(0, 30), activeOrderId: id })),
    }),
    {
      name: "atmosfera",
      version: 1,
      partialize: ({ seenSplash: _s, ...rest }) => rest,
    },
  ),
);

export const bagCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
