import { FRESHNESS } from "@/config/market";

export type FreshnessState = "none" | "fresh" | "aging" | "stale";

export function freshnessOf(observedAt: Date | null, now: number = Date.now()): { state: FreshnessState; ageMs: number | null } {
  if (!observedAt) return { state: "none", ageMs: null };
  const ageMs = Math.max(0, now - observedAt.getTime());
  const state = ageMs <= FRESHNESS.freshMs ? "fresh" : ageMs >= FRESHNESS.staleMs ? "stale" : "aging";
  return { state, ageMs };
}

/** "5 min ago", "3 h ago", "2 d ago". */
export function formatAge(ageMs: number): string {
  const min = Math.round(ageMs / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

/** The API reports UTC times without a zone suffix. "0001-01-01..." means no order was observed. */
export function parseAodpDate(value: unknown): Date | null {
  if (typeof value !== "string" || value === "" || value.startsWith("0001-")) return null;
  const d = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Server request time. Pages call this once so every age on the page is measured from the same instant. */
export function requestTime(): number {
  return Date.now();
}
