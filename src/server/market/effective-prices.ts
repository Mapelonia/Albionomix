import "server-only";
import type { AlbionServer } from "@/config/albion";
import { buildPriceCells, cellKey, type PriceCell, type PriceType, type PricingMode, type ResolvedPrice } from "@/lib/market/pricing";
import { getCachedPrices } from "@/server/queries/market";
import { getPreferences } from "@/server/queries/preferences";
import { listOverridesForItems } from "@/server/queries/price-overrides";

/**
 * The prices a calculation should use for one user on one server.
 *
 * Nothing is stored: every call reads the user's saved price source, their manual prices and the
 * cached market prices, then resolves them. A calculator that calls this on each render therefore
 * reflects a changed price, a changed price source or a market update on its next request.
 * Manual prices are read from `market_price_overrides` and market prices from `market_prices`;
 * a market update only writes to the second table, so it can never replace a manual price.
 */
export async function getEffectivePrices(
  userId: string,
  server: AlbionServer,
  itemIds: string[],
  options: { city?: string | null; quality?: number | null; mode?: PricingMode } = {},
): Promise<Map<string, PriceCell>> {
  const ids = [...new Set(itemIds)];
  const mode = options.mode ?? (await getPreferences(userId)).pricingMode;
  const [autoRows, overrides] = await Promise.all([
    getCachedPrices(server, ids, options.city ?? null, options.quality ?? null),
    listOverridesForItems(userId, server, ids),
  ]);

  const manual = overrides.filter(
    (o) => (!options.city || o.city === options.city) && (!options.quality || o.quality === options.quality),
  );
  const cells = buildPriceCells({ mode, autoRows, overrides: manual });
  return new Map(cells.map((c) => [cellKey(c.itemId, c.city, c.quality), c]));
}

/** One effective price, or null when the price source leaves none (for example no manual price in manual mode). */
export async function getEffectivePrice(
  userId: string,
  server: AlbionServer,
  q: { itemId: string; city: string; quality: number; type: PriceType },
  mode?: PricingMode,
): Promise<ResolvedPrice | null> {
  const cells = await getEffectivePrices(userId, server, [q.itemId], { city: q.city, quality: q.quality, mode });
  const cell = cells.get(cellKey(q.itemId, q.city, q.quality));
  return cell ? cell[q.type] : null;
}
