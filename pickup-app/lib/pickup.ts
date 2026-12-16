/**
 * Pickup scheduling: respects store hours, preparation time and slot capacity.
 * Pure functions — the server calls them with live order load, the client uses
 * the API result for display.
 */
import type { Store } from "./types";

export interface Slot {
  /** ISO timestamp of the slot start. */
  at: string;
  /** "HH:MM" in store-local time. */
  label: string;
  available: boolean;
  remaining: number;
  /** 0 = today, 1 = tomorrow (store-local). */
  dayOffset: number;
}

export interface StoreStatus {
  open: boolean;
  opensAt?: string;
  closesAt?: string;
  acceptingOrders: boolean;
}

/** Wall-clock parts of a date in a time zone. */
export function zoned(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hour12: false, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const hour = Number(get("hour")) % 24;
  return {
    day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday")),
    minutes: hour * 60 + Number(get("minute")),
    label: `${String(hour).padStart(2, "0")}:${get("minute")}`,
  };
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function formatTime(hhmm: string, locale: "en" | "es" = "en") {
  const [h, m] = hhmm.split(":").map(Number);
  if (locale === "es") return `${h}:${String(m).padStart(2, "0")}`;
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour} ${suffix}` : `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function storeStatus(store: Store, now = new Date()): StoreStatus {
  const z = zoned(now, store.timezone);
  const today = store.hours.find((h) => h.day === z.day);
  const open = !!today && !today.closed && z.minutes >= toMin(today.open) && z.minutes < toMin(today.close);
  let opensAt: string | undefined;
  if (!open) {
    if (today && !today.closed && z.minutes < toMin(today.open)) opensAt = today.open;
    else {
      for (let i = 1; i <= 7; i++) {
        const h = store.hours.find((x) => x.day === (z.day + i) % 7);
        if (h && !h.closed) { opensAt = h.open; break; }
      }
    }
  }
  return { open, opensAt, closesAt: today?.close, acceptingOrders: store.acceptingOrders };
}

/** Preparation estimate: base store time plus the slowest item, plus a little per extra drink. */
export function prepMinutes(store: Store, itemPrep: number[], queueDepth = 0) {
  if (itemPrep.length === 0) return store.basePrepMinutes;
  const slowest = Math.max(...itemPrep);
  const extra = Math.max(0, itemPrep.length - 1);
  return Math.round(store.basePrepMinutes + slowest + extra * 1.5 + Math.min(10, queueDepth * 0.5));
}

export interface SlotInput {
  store: Store;
  now?: Date;
  prep: number;
  /** Drinks already committed per slot start (ISO → count). */
  load: Record<string, number>;
  /** Drinks in this order. */
  items: number;
  slotMinutes: number;
  windowHours: number;
}

export function buildSlots({ store, now = new Date(), prep, load, items, slotMinutes, windowHours }: SlotInput): Slot[] {
  const slotMs = slotMinutes * 60_000;
  const earliest = now.getTime() + prep * 60_000;
  let t = Math.ceil(earliest / slotMs) * slotMs;
  const end = now.getTime() + windowHours * 3_600_000;
  const out: Slot[] = [];
  const today = zoned(now, store.timezone).day;
  for (; t <= end && out.length < 96; t += slotMs) {
    const d = new Date(t);
    const z = zoned(d, store.timezone);
    const h = store.hours.find((x) => x.day === z.day);
    if (!h || h.closed) continue;
    // Pickup must fall inside opening hours, and the bar needs to be open to prepare it.
    if (z.minutes < toMin(h.open) + Math.min(prep, 15) || z.minutes > toMin(h.close) - 5) continue;
    const used = load[d.toISOString()] ?? 0;
    const remaining = Math.max(0, store.capacityPerSlot - used);
    out.push({ at: d.toISOString(), label: z.label, available: store.acceptingOrders && remaining >= Math.max(1, items), remaining, dayOffset: (z.day - today + 7) % 7 });
  }
  return out;
}

export function firstAvailable(slots: Slot[]) {
  return slots.find((s) => s.available);
}
