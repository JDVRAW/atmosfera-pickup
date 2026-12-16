"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Localized, Reward, Settings, Store, Tier, User } from "../types";
import type { Catalog } from "../pricing";
import type { StoreStatus } from "../pickup";
import { api } from "./api";
import { useStore } from "./store";

export interface Bootstrap {
  catalog: Catalog;
  stores: (Store & { status: StoreStatus })[];
  settings: Settings;
  tiers: Tier[];
  rewards: Reward[];
  user: User | null;
  integrations: { demo: boolean; demoPassword?: string; payments: "stripe" | "sandbox"; stripePublishableKey?: string };
}

interface Ctx {
  data: Bootstrap | null;
  error: string | null;
  refresh: () => Promise<void>;
  setUser: (u: User | null) => void;
  toast: (message: string) => void;
  toastMessage: { id: number; text: string } | null;
}

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Bootstrap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToast] = useState<Ctx["toastMessage"]>(null);

  const refresh = useCallback(async () => {
    try {
      const d = await api<Bootstrap>("/api/bootstrap");
      setData(d);
      setError(null);
      const { storeId, set } = useStore.getState();
      if (!d.stores.some((s) => s.id === storeId)) set({ storeId: d.stores[0]?.id ?? "" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "error");
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const toast = useCallback((text: string) => {
    const id = Date.now();
    setToast({ id, text });
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 2600);
  }, []);

  const setUser = useCallback((user: User | null) => setData((d) => (d ? { ...d, user } : d)), []);
  const value = useMemo(() => ({ data, error, refresh, setUser, toast, toastMessage }), [data, error, refresh, setUser, toast, toastMessage]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

/** Bootstrap data, guaranteed loaded (pages render under <Shell>, which waits for it). */
export function useData() {
  const { data } = useApp();
  if (!data) throw new Error("App data not loaded");
  return data;
}

/** `t("English", "Español")` and `l(localized)`. */
export function useT() {
  const locale = useStore((s) => s.locale);
  return useMemo(() => ({
    locale,
    t: (en: string, es: string) => (locale === "es" ? es : en),
    l: (v: Localized) => v[locale] ?? v.en,
  }), [locale]);
}

export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

export function useSelectedStore() {
  const { stores } = useData();
  const id = useStore((s) => s.storeId);
  return stores.find((s) => s.id === id) ?? stores[0];
}
