import type { Tier } from "./types";

export function tierProgress(tiers: Tier[], lifetimePoints: number) {
  const sorted = [...tiers].sort((a, b) => a.threshold - b.threshold);
  const current = [...sorted].reverse().find((t) => lifetimePoints >= t.threshold) ?? sorted[0];
  const next = sorted.find((t) => t.threshold > lifetimePoints);
  const span = next ? next.threshold - current.threshold : 1;
  const ratio = next ? Math.min(1, Math.max(0, (lifetimePoints - current.threshold) / span)) : 1;
  return { current, next, ratio, remaining: next ? next.threshold - lifetimePoints : 0 };
}
