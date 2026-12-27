import type { MarketPriceOverride, MarketPriceRow } from "@/db/schema";

/**
 * Hybrid pricing. Pure functions: nothing here reads the database or the clock, so the same
 * inputs always give the same prices and results can be recomputed whenever a price changes.
 *
 *  automatic  market prices only
 *  manual     the user's own prices only
 *  hybrid     the user's price where one exists, otherwise the market price
 *
 * Price types map to the Albion Online Data Project fields like this:
 *  sell  lowest sell order  (sell_price_min)
 *  buy   highest buy order  (buy_price_max)
 */
export const PRICING_MODES = ["automatic", "manual", "hybrid"] as const;
export type PricingMode = (typeof PRICING_MODES)[number];

export const PRICE_TYPES = ["sell", "buy"] as const;
export type PriceType = (typeof PRICE_TYPES)[number];

export type PriceSource = "manual" | "automatic" | "none";

export type AutomaticPrice = {
  price: number | null;
  /** When the game client last observed the order. */
  observedAt: Date | null;
};

export type ManualPrice = { price: number; updatedAt: Date };

export type ResolvedPrice = {
  type: PriceType;
  /** The price calculations should use, or null when the mode leaves no price. */
  effective: number | null;
  source: PriceSource;
  automatic: AutomaticPrice;
  manual: ManualPrice | null;
  /** A manual price exists but the current mode does not use it. */
  manualUnused: boolean;
  /** A market price exists but the current mode does not use it. */
  automaticUnused: boolean;
};

export const MODE_LABELS: Record<PricingMode, { label: string; description: string }> = {
  automatic: { label: "Automatic", description: "Use market prices from the Albion Online Data Project. Your own prices are ignored." },
  manual: { label: "Manual", description: "Use only the prices you entered. Items without one have no price." },
  hybrid: { label: "Hybrid", description: "Use your price where you set one, otherwise the market price." },
};

export function resolvePrice(
  mode: PricingMode,
  type: PriceType,
  automatic: AutomaticPrice,
  manual: ManualPrice | null,
): ResolvedPrice {
  const hasAuto = automatic.price !== null && automatic.observedAt !== null;
  let effective: number | null = null;
  let source: PriceSource = "none";

  if (mode === "automatic") {
    if (hasAuto) [effective, source] = [automatic.price, "automatic"];
  } else if (mode === "manual") {
    if (manual) [effective, source] = [manual.price, "manual"];
  } else if (manual) {
    [effective, source] = [manual.price, "manual"];
  } else if (hasAuto) {
    [effective, source] = [automatic.price, "automatic"];
  }

  return {
    type,
    effective,
    source,
    automatic,
    manual,
    manualUnused: manual !== null && source !== "manual",
    automaticUnused: hasAuto && source !== "automatic",
  };
}

export type PriceCell = {
  itemId: string;
  city: string;
  quality: number;
  sell: ResolvedPrice;
  buy: ResolvedPrice;
  /** Effective sell price minus effective buy price. Null unless both exist. */
  spread: number | null;
  /** When Albionomix last retrieved the market row. Null when there is none. */
  fetchedAt: Date | null;
};

export const cellKey = (itemId: string, city: string, quality: number) => `${itemId}|${city}|${quality}`;

type ManualRow = Pick<MarketPriceOverride, "itemId" | "city" | "quality" | "priceType" | "price" | "updatedAt">;

const hasAnyPrice = (r: MarketPriceRow) =>
  r.sellPriceMin !== null || r.sellPriceMax !== null || r.buyPriceMin !== null || r.buyPriceMax !== null;

/**
 * Combines market rows and the user's overrides into one cell per item, city and quality.
 * Both inputs must be for the same server; callers filter by server before calling.
 * Overrides that have no market row still produce a cell, except in automatic mode, which
 * ignores them.
 */
export function buildPriceCells(input: {
  mode: PricingMode;
  autoRows: readonly MarketPriceRow[];
  overrides: readonly ManualRow[];
  /** Include cells that exist only because of an override, even in automatic mode. For manage lists. */
  includeAllOverrides?: boolean;
}): PriceCell[] {
  const { mode, autoRows, overrides, includeAllOverrides = false } = input;

  const auto = new Map<string, MarketPriceRow>();
  for (const r of autoRows) auto.set(cellKey(r.itemId, r.city, r.quality), r);

  const manual = new Map<string, ManualPrice>();
  for (const o of overrides) {
    if (o.priceType === "sell" || o.priceType === "buy") {
      manual.set(`${cellKey(o.itemId, o.city, o.quality)}|${o.priceType}`, { price: o.price, updatedAt: o.updatedAt });
    }
  }

  const keys = new Set<string>();
  for (const [k, r] of auto) if (hasAnyPrice(r)) keys.add(k);
  if (mode !== "automatic" || includeAllOverrides) for (const o of overrides) keys.add(cellKey(o.itemId, o.city, o.quality));

  const cells: PriceCell[] = [];
  for (const key of keys) {
    const row = auto.get(key);
    const [itemId, city, q] = key.split("|");
    const quality = Number(q);
    const sell = resolvePrice(mode, "sell", { price: row?.sellPriceMin ?? null, observedAt: row?.sellPriceMinAt ?? null }, manual.get(`${key}|sell`) ?? null);
    const buy = resolvePrice(mode, "buy", { price: row?.buyPriceMax ?? null, observedAt: row?.buyPriceMaxAt ?? null }, manual.get(`${key}|buy`) ?? null);
    cells.push({
      itemId, city, quality, sell, buy,
      spread: sell.effective !== null && buy.effective !== null ? sell.effective - buy.effective : null,
      fetchedAt: row?.fetchedAt ?? null,
    });
  }
  return cells;
}

/** Which kind of item an override is for, used to group the manage list. */
export type OverrideGroup = "raw" | "refined" | "equipment" | "other";

export const OVERRIDE_GROUPS: readonly { key: OverrideGroup; label: string }[] = [
  { key: "raw", label: "Raw resources" },
  { key: "refined", label: "Refined resources" },
  { key: "equipment", label: "Equipment" },
  { key: "other", label: "Other items" },
];

const EQUIPMENT = new Set(["weapons", "offhands", "head", "armors", "shoes", "capes", "bags", "gathering"]);

export function overrideGroupFor(category: string | null, subcategory: string | null): OverrideGroup {
  if (category === "crafting" && subcategory === "resources") return "raw";
  if (category === "crafting" && subcategory === "refinedresources") return "refined";
  if (category && EQUIPMENT.has(category)) return "equipment";
  return "other";
}
