import { describe, expect, it } from "vitest";
import { buildSlots, firstAvailable, prepMinutes, storeStatus } from "@/lib/pickup";
import type { Store } from "@/lib/types";

const store: Store = {
  id: "t", name: "Test", address: "", city: "", lat: 0, lng: 0, timezone: "UTC", phone: "",
  hours: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: "07:00", close: "20:00" })),
  capacityPerSlot: 4, basePrepMinutes: 6, acceptingOrders: true,
};
const at = (hhmm: string) => new Date(`2026-12-16T${hhmm}:00Z`); // a Wednesday

describe("store status", () => {
  it("is open inside hours and closed outside them", () => {
    expect(storeStatus(store, at("10:00")).open).toBe(true);
    expect(storeStatus(store, at("06:59")).open).toBe(false);
    expect(storeStatus(store, at("20:00")).open).toBe(false);
  });
  it("reports the next opening time", () => {
    expect(storeStatus(store, at("05:00")).opensAt).toBe("07:00");
    expect(storeStatus(store, at("22:00")).opensAt).toBe("07:00");
  });
  it("respects closed days", () => {
    const s = { ...store, hours: store.hours.map((h) => (h.day === 3 ? { ...h, closed: true } : h)) };
    expect(storeStatus(s, at("10:00")).open).toBe(false);
  });
});

describe("preparation time", () => {
  it("grows with slow items, more items and a longer queue", () => {
    expect(prepMinutes(store, [])).toBe(6);
    expect(prepMinutes(store, [4])).toBe(10);
    expect(prepMinutes(store, [4, 4, 4])).toBe(13);
    expect(prepMinutes(store, [4], 10)).toBeGreaterThan(prepMinutes(store, [4]));
  });
});

describe("pickup slots", () => {
  const base = { store, prep: 10, load: {}, items: 1, slotMinutes: 10, windowHours: 4 };

  it("never offers a time before the order can be ready", () => {
    const slots = buildSlots({ ...base, now: at("10:03") });
    expect(slots[0].label).toBe("10:20");
  });

  it("stays within opening hours", () => {
    const evening = buildSlots({ ...base, now: at("19:00") });
    expect(evening.at(-1)!.label <= "19:55").toBe(true);
    const early = buildSlots({ ...base, now: at("05:00"), windowHours: 6 });
    expect(early[0].label >= "07:10").toBe(true);
  });

  it("marks full windows unavailable and skips to the next one for ASAP", () => {
    const now = at("10:03");
    const full = new Date("2026-12-16T10:20:00Z").toISOString();
    const slots = buildSlots({ ...base, now, load: { [full]: 4 } });
    expect(slots[0].available).toBe(false);
    expect(firstAvailable(slots)!.label).toBe("10:30");
  });

  it("needs room for every drink in the order", () => {
    const now = at("10:03");
    const partly = new Date("2026-12-16T10:20:00Z").toISOString();
    const slots = buildSlots({ ...base, now, items: 3, load: { [partly]: 2 } });
    expect(slots[0].available).toBe(false);
    expect(slots[1].available).toBe(true);
  });

  it("offers nothing when the store has paused orders", () => {
    const slots = buildSlots({ ...base, store: { ...store, acceptingOrders: false }, now: at("10:00") });
    expect(slots.every((s) => !s.available)).toBe(true);
  });
});
