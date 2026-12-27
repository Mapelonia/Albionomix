import "server-only";
import { buildPriceCells, cellKey, type PriceCell, type PricingMode } from "@/lib/market/pricing";
import { findOpportunities, type OptimizerData } from "@/lib/optimizer/engine";
import type { OptimizerFilters, OptimizerResult, OptimizerSettings } from "@/lib/optimizer/types";
import { getCacheStamp, getServerPrices } from "@/server/queries/market";
import { listOverrides } from "@/server/queries/price-overrides";
import { getSpecializationLevels } from "@/server/queries/specializations";

export type OptimizerPrefs = {
  pricingMode: PricingMode;
  salesTaxPercent: number;
  setupFeePercent: number;
  craftingStationFee: number;
  refiningStationFee: number;
  craftingCity: string;
  refiningCity: string;
};

/**
 * Reading every cached price of a server is the biggest read the app does. The rows are public
 * market data (not user data), so they are kept in memory per server instance and reused until the
 * cache fingerprint changes. The check costs one small aggregate query instead of the whole read.
 */
const priceMemo = new Map<string, { stamp: number; rows: Awaited<ReturnType<typeof getServerPrices>> }>();
const MAX_MEMO_ENTRIES = 6;

async function getCachedServerPrices(server: string, quality: number, cities: string[] | null) {
  const key = `${server}|${quality}|${cities ? [...cities].sort().join(",") : "*"}`;
  const stamp = await getCacheStamp(server);
  const hit = priceMemo.get(key);
  if (hit && hit.stamp === stamp) return hit.rows;

  const rows = await getServerPrices(server, quality, cities);
  priceMemo.delete(key);
  priceMemo.set(key, { stamp, rows });
  while (priceMemo.size > MAX_MEMO_ENTRIES) priceMemo.delete(priceMemo.keys().next().value as string);
  return rows;
}

export type LoadedOptimizerData = {
  data: OptimizerData;
  settings: OptimizerSettings;
  /** Cached price rows that were read, for "is the cache empty?" messages. */
  cachedPriceRows: number;
};

/**
 * Loads what the optimizer needs with four queries, whatever the number of items: the user's
 * specializations, their manual prices, and one read of the cached market prices of the server.
 * Prices are resolved with the user's price source (automatic, manual or hybrid).
 */
export async function loadOptimizerData(userId: string, filters: OptimizerFilters, prefs: OptimizerPrefs, now: number): Promise<LoadedOptimizerData> {
  // Only load the cities that can matter. "Any" city or a free selling city needs all of them.
  let cities: string[] | null = null;
  if (filters.city !== "any" && filters.sellCity) {
    const crafting = filters.city ? [filters.city] : [prefs.craftingCity, prefs.refiningCity];
    cities = [...new Set([...crafting, filters.sellCity])];
  }

  const [craftingLevels, refiningLevels, overrides, autoRows] = await Promise.all([
    getSpecializationLevels(userId, "crafting"),
    getSpecializationLevels(userId, "refining"),
    listOverrides(userId, filters.server),
    getCachedServerPrices(filters.server, 1, cities),
  ]);

  const cells = buildPriceCells({
    mode: prefs.pricingMode,
    autoRows,
    overrides: overrides.filter((o) => o.quality === 1),
  });
  const prices = new Map<string, PriceCell>(cells.map((c) => [cellKey(c.itemId, c.city, c.quality), c]));

  return {
    data: { prices, craftingLevels, refiningLevels },
    settings: {
      mode: prefs.pricingMode,
      salesTaxPercent: prefs.salesTaxPercent,
      setupFeePercent: prefs.setupFeePercent,
      craftingStationFee: prefs.craftingStationFee,
      refiningStationFee: prefs.refiningStationFee,
      preferredCraftCity: prefs.craftingCity,
      preferredRefineCity: prefs.refiningCity,
      now,
    },
    cachedPriceRows: autoRows.length,
  };
}

export async function runOptimizer(userId: string, filters: OptimizerFilters, prefs: OptimizerPrefs, now: number): Promise<OptimizerResult> {
  const { data, settings } = await loadOptimizerData(userId, filters, prefs, now);
  return findOpportunities(data, settings, filters);
}

/**
 * Runs the optimizer for several filter sets over one load of the data. The dashboard uses this
 * to rank crafting and refining separately without reading the database twice.
 */
export async function runOptimizerMany<K extends string>(
  userId: string,
  base: OptimizerFilters,
  variants: Record<K, Partial<OptimizerFilters>>,
  prefs: OptimizerPrefs,
  now: number,
): Promise<{ results: Record<K, OptimizerResult>; loaded: LoadedOptimizerData }> {
  const loaded = await loadOptimizerData(userId, base, prefs, now);
  const results = {} as Record<K, OptimizerResult>;
  for (const key of Object.keys(variants) as K[]) {
    results[key] = findOpportunities(loaded.data, loaded.settings, { ...base, ...variants[key] });
  }
  return { results, loaded };
}
