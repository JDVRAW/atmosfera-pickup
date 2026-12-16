"use client";
import { useCallback, useEffect, useState } from "react";
import type { CartLine, Order } from "../types";
import { api } from "./api";
import { uid, useStore } from "./store";

export type PublicOrder = Omit<Order, "payment"> & { payment: { method: string; status: string; provider: string } };

export function useOrders() {
  const ids = useStore((s) => s.orderIds);
  const [orders, setOrders] = useState<PublicOrder[] | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    try {
      const d = await api<{ orders: PublicOrder[] }>(`/api/orders?ids=${ids.join(",")}`);
      setOrders(d.orders); setError(false);
    } catch { setError(true); }
  }, [ids]);
  useEffect(() => { load(); }, [load]);
  return { orders, error, reload: load };
}

/** Rebuilds bag lines from a past order. Prices and availability are re-checked by the server at the bag. */
export function linesFromOrder(order: PublicOrder): CartLine[] {
  const out: CartLine[] = [];
  for (const l of order.lines) {
    if (l.kind === "coffee" && l.productId) out.push({ lineId: uid(), kind: "coffee", productId: l.productId, selections: l.selections ?? {}, instructions: l.instructions, quantity: l.quantity });
    else if (l.kind === "merch" && l.productId && l.sku) out.push({ lineId: uid(), kind: "merch", productId: l.productId, sku: l.sku, quantity: l.quantity, fulfillment: l.fulfillment === "ship" ? "ship" : "pickup" });
  }
  return out;
}

export function reorder(order: PublicOrder) {
  const { addLine } = useStore.getState();
  const lines = linesFromOrder(order);
  lines.forEach(addLine);
  return lines.length;
}

/** Live order: subscribes to the server stream and falls back to polling. */
export function useLiveOrder(id: string) {
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [state, setState] = useState<"loading" | "live" | "reconnecting" | "missing">("loading");
  useEffect(() => {
    let closed = false;
    let es: EventSource | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    const fetchOnce = async () => {
      try { const d = await api<{ order: PublicOrder }>(`/api/orders/${id}`); if (!closed) setOrder(d.order); }
      catch (e) { if (!closed && (e as { status?: number }).status === 404) setState("missing"); }
    };
    const connect = () => {
      es = new EventSource(`/api/orders/${id}/stream`);
      es.onmessage = (ev) => {
        const d = JSON.parse(ev.data);
        if (d.error) { setState("missing"); es?.close(); return; }
        setOrder(d.order); setState("live");
        if (poll) { clearInterval(poll); poll = null; }
      };
      es.onerror = () => {
        if (closed) return;
        setState((s) => (s === "missing" ? s : "reconnecting"));
        poll ??= setInterval(fetchOnce, 8000);
      };
    };
    fetchOnce();
    if (typeof EventSource !== "undefined") connect(); else poll = setInterval(fetchOnce, 6000);
    return () => { closed = true; es?.close(); if (poll) clearInterval(poll); };
  }, [id]);
  return { order, state };
}
