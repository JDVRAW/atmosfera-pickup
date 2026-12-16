"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Quote } from "../server/orders";
import { api, ApiError } from "./api";
import { useStore } from "./store";

export type { Quote };

export interface QuoteExtras { promoCode?: string; rewardId?: string; tipPercent?: number; tipCustom?: number; giftCardCode?: string }

/** Server-priced bag. Re-requests whenever the bag, store, pickup choice or discounts change. */
export function useQuote(extras: QuoteExtras = {}) {
  const lines = useStore((s) => s.lines);
  const storeId = useStore((s) => s.storeId);
  const pickup = useStore((s) => s.pickup);
  const locale = useStore((s) => s.locale);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const key = JSON.stringify([lines, storeId, pickup, locale, extras]);

  const load = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    try {
      const { lines, storeId, pickup, locale } = useStore.getState();
      const q = await api<Quote>("/api/quote", { method: "POST", body: { lines, storeId, pickup, locale, ...JSON.parse(key)[4] } });
      if (id === seq.current) { setQuote(q); setError(null); }
    } catch (e) {
      if (id === seq.current) setError(e instanceof ApiError ? e.message : "error");
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [key]);

  useEffect(() => { load(); }, [load]);
  return { quote, error, loading, reload: load };
}
