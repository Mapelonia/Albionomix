import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull, like, lt, notLike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  marketApiState,
  marketHistoryFetches,
  marketPriceHistory,
  marketPrices,
  type MarketApiState,
  type MarketHistoryRow,
  type MarketPriceRow,
} from "@/db/schema";
import { MARKET_TIMING } from "@/config/market";
import type { HistoryPoint, PriceRow } from "@/server/market/aodp-client";

const hasAnyPrice = or(
  isNotNull(marketPrices.sellPriceMin),
  isNotNull(marketPrices.sellPriceMax),
  isNotNull(marketPrices.buyPriceMin),
  isNotNull(marketPrices.buyPriceMax),
);

/* ---------------------------------------------------------------- prices */

export async function getCachedPrices(
  server: string,
  itemIds: string[],
  city: string | null,
  quality: number | null,
): Promise<MarketPriceRow[]> {
  if (itemIds.length === 0) return [];
  return db
    .select()
    .from(marketPrices)
    .where(
      and(
        eq(marketPrices.server, server),
        inArray(marketPrices.itemId, itemIds),
        city ? eq(marketPrices.city, city) : undefined,
        quality ? eq(marketPrices.quality, quality) : undefined,
      ),
    );
}

/** Most recently retrieved rows that have at least one price. Used when no item is searched. */
export async function getRecentPrices(
  server: string,
  f: { city: string | null; tier: number | null; enchant: number | null; quality: number | null },
  limit: number,
): Promise<MarketPriceRow[]> {
  return db
    .select()
    .from(marketPrices)
    .where(
      and(
        eq(marketPrices.server, server),
        hasAnyPrice,
        f.city ? eq(marketPrices.city, f.city) : undefined,
        f.quality ? eq(marketPrices.quality, f.quality) : undefined,
        f.tier ? like(marketPrices.itemId, `T${f.tier}\\_%`) : undefined,
        f.enchant === null ? undefined : f.enchant === 0 ? notLike(marketPrices.itemId, "%@%") : like(marketPrices.itemId, `%@${f.enchant}`),
      ),
    )
    .orderBy(desc(marketPrices.fetchedAt))
    .limit(limit);
}

/**
 * Every cached row of one quality that has at least one price, for one server. One query feeds a
 * whole optimization run, so the optimizer never queries per item. Only the columns it needs.
 */
export async function getServerPrices(server: string, quality: number, cities: string[] | null): Promise<MarketPriceRow[]> {
  const cols = {
    server: marketPrices.server,
    itemId: marketPrices.itemId,
    city: marketPrices.city,
    quality: marketPrices.quality,
    sellPriceMin: marketPrices.sellPriceMin,
    sellPriceMinAt: marketPrices.sellPriceMinAt,
    sellPriceMax: marketPrices.sellPriceMax,
    sellPriceMaxAt: marketPrices.sellPriceMaxAt,
    buyPriceMin: marketPrices.buyPriceMin,
    buyPriceMinAt: marketPrices.buyPriceMinAt,
    buyPriceMax: marketPrices.buyPriceMax,
    buyPriceMaxAt: marketPrices.buyPriceMaxAt,
    fetchedAt: marketPrices.fetchedAt,
  };
  return db
    .select(cols)
    .from(marketPrices)
    .where(
      and(
        eq(marketPrices.server, server),
        eq(marketPrices.quality, quality),
        hasAnyPrice,
        cities && cities.length ? inArray(marketPrices.city, cities) : undefined,
      ),
    );
}

/**
 * A cheap fingerprint of the cached prices of a server: the newest retrieval time. Every refresh
 * writes a newer fetched_at, so the stamp changes whenever any price row changes.
 */
export async function getCacheStamp(server: string): Promise<number> {
  const [row] = await db
    .select({ latest: sql<string | null>`max(${marketPrices.fetchedAt})` })
    .from(marketPrices)
    .where(eq(marketPrices.server, server));
  return row?.latest ? new Date(row.latest).getTime() : 0;
}

export type CacheStats = {
  rows: number;
  /** Most recent time Albionomix retrieved any price for the server. */
  lastFetchedAt: Date | null;
  /** Newest order observation in the cache. */
  newestObservedAt: Date | null;
};

/** One aggregate query: how much is cached for a server and how recent it is. */
export async function getCacheStats(server: string): Promise<CacheStats> {
  const [row] = await db
    .select({
      rows: sql<number>`count(*)::int`,
      lastFetchedAt: sql<string | null>`max(${marketPrices.fetchedAt})`,
      sellAt: sql<string | null>`max(${marketPrices.sellPriceMinAt})`,
      buyAt: sql<string | null>`max(${marketPrices.buyPriceMaxAt})`,
    })
    .from(marketPrices)
    .where(eq(marketPrices.server, server));

  const date = (v: string | Date | null | undefined) => (v ? new Date(v) : null);
  const sell = date(row?.sellAt);
  const buy = date(row?.buyAt);
  return {
    rows: row?.rows ?? 0,
    lastFetchedAt: date(row?.lastFetchedAt),
    newestObservedAt: sell && buy ? (sell > buy ? sell : buy) : (sell ?? buy),
  };
}

/** When each (item, city, quality) cell was last retrieved. */
export async function getFetchedAt(
  server: string,
  itemIds: string[],
  cities: string[],
): Promise<Map<string, Date>> {
  const out = new Map<string, Date>();
  if (itemIds.length === 0) return out;
  const rows = await db
    .select({ itemId: marketPrices.itemId, city: marketPrices.city, quality: marketPrices.quality, fetchedAt: marketPrices.fetchedAt })
    .from(marketPrices)
    .where(and(eq(marketPrices.server, server), inArray(marketPrices.itemId, itemIds), inArray(marketPrices.city, cities)));
  for (const r of rows) out.set(`${r.itemId}|${r.city}|${r.quality}`, r.fetchedAt);
  return out;
}

const CHUNK = 400;

export async function upsertPrices(server: string, rows: PriceRow[], fetchedAt: Date) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK).map((r) => ({ server, fetchedAt, ...r }));
    await db
      .insert(marketPrices)
      .values(chunk)
      .onConflictDoUpdate({
        target: [marketPrices.server, marketPrices.itemId, marketPrices.city, marketPrices.quality],
        set: {
          sellPriceMin: sql`excluded.sell_price_min`,
          sellPriceMinAt: sql`excluded.sell_price_min_at`,
          sellPriceMax: sql`excluded.sell_price_max`,
          sellPriceMaxAt: sql`excluded.sell_price_max_at`,
          buyPriceMin: sql`excluded.buy_price_min`,
          buyPriceMinAt: sql`excluded.buy_price_min_at`,
          buyPriceMax: sql`excluded.buy_price_max`,
          buyPriceMaxAt: sql`excluded.buy_price_max_at`,
          fetchedAt: sql`excluded.fetched_at`,
        },
      });
  }
}

/* --------------------------------------------------------------- history */

export async function getHistory(
  server: string,
  itemId: string,
  city: string,
  quality: number,
): Promise<{ points: MarketHistoryRow[]; fetchedAt: Date | null }> {
  const [points, [fetch]] = await Promise.all([
    db
      .select()
      .from(marketPriceHistory)
      .where(
        and(
          eq(marketPriceHistory.server, server),
          eq(marketPriceHistory.itemId, itemId),
          eq(marketPriceHistory.city, city),
          eq(marketPriceHistory.quality, quality),
          eq(marketPriceHistory.timeScale, 24),
        ),
      )
      .orderBy(marketPriceHistory.bucketAt),
    db
      .select({ fetchedAt: marketHistoryFetches.fetchedAt })
      .from(marketHistoryFetches)
      .where(
        and(
          eq(marketHistoryFetches.server, server),
          eq(marketHistoryFetches.itemId, itemId),
          eq(marketHistoryFetches.city, city),
          eq(marketHistoryFetches.quality, quality),
          eq(marketHistoryFetches.timeScale, 24),
        ),
      )
      .limit(1),
  ]);
  return { points, fetchedAt: fetch?.fetchedAt ?? null };
}

export async function saveHistory(
  server: string,
  key: { itemId: string; city: string; quality: number },
  points: HistoryPoint[],
  fetchedAt: Date,
) {
  const mine = points.filter((p) => p.itemId === key.itemId && p.city === key.city && p.quality === key.quality);
  for (let i = 0; i < mine.length; i += CHUNK) {
    await db
      .insert(marketPriceHistory)
      .values(
        mine.slice(i, i + CHUNK).map((p) => ({
          server, itemId: p.itemId, city: p.city, quality: p.quality, timeScale: 24,
          bucketAt: p.at, itemCount: p.itemCount, avgPrice: p.avgPrice, fetchedAt,
        })),
      )
      .onConflictDoUpdate({
        target: [marketPriceHistory.server, marketPriceHistory.itemId, marketPriceHistory.city, marketPriceHistory.quality, marketPriceHistory.timeScale, marketPriceHistory.bucketAt],
        set: { itemCount: sql`excluded.item_count`, avgPrice: sql`excluded.avg_price`, fetchedAt: sql`excluded.fetched_at` },
      });
  }
  await db
    .insert(marketHistoryFetches)
    .values({ server, ...key, timeScale: 24, fetchedAt, pointCount: mine.length })
    .onConflictDoUpdate({
      target: [marketHistoryFetches.server, marketHistoryFetches.itemId, marketHistoryFetches.city, marketHistoryFetches.quality, marketHistoryFetches.timeScale],
      set: { fetchedAt, pointCount: mine.length },
    });
}

/* ------------------------------------------------------------- API state */

export async function getApiState(server: string): Promise<MarketApiState | null> {
  const [row] = await db.select().from(marketApiState).where(eq(marketApiState.server, server)).limit(1);
  return row ?? null;
}

/**
 * Takes the per-server lease so only one refresh talks to the API at a time, across all app
 * instances. Returns false when another refresh holds it.
 */
export async function tryAcquireLease(server: string): Promise<boolean> {
  await db.insert(marketApiState).values({ server }).onConflictDoNothing();
  const rows = await db
    .update(marketApiState)
    .set({ leaseUntil: sql`now() + ${MARKET_TIMING.leaseMs} * interval '1 millisecond'` })
    .where(and(eq(marketApiState.server, server), or(isNull(marketApiState.leaseUntil), lt(marketApiState.leaseUntil, sql`now()`))))
    .returning({ server: marketApiState.server });
  return rows.length > 0;
}

export async function releaseLease(server: string) {
  await db.update(marketApiState).set({ leaseUntil: null }).where(eq(marketApiState.server, server));
}

export async function markRequestSent(server: string, at: Date) {
  await db.update(marketApiState).set({ lastRequestAt: at }).where(eq(marketApiState.server, server));
}

export async function recordSuccess(server: string, at: Date) {
  await db
    .update(marketApiState)
    .set({ lastSuccessAt: at, consecutiveFailures: 0, lastError: null, blockedUntil: null, blockReason: null })
    .where(eq(marketApiState.server, server));
}

export async function recordBlocked(server: string, until: Date, reason: "rate_limit" | "backoff", error: string) {
  await db
    .update(marketApiState)
    .set({ blockedUntil: until, blockReason: reason, lastError: error })
    .where(eq(marketApiState.server, server));
}

/** Increments the failure counter and returns the new count. */
export async function recordFailure(server: string, error: string): Promise<number> {
  const [row] = await db
    .update(marketApiState)
    .set({ consecutiveFailures: sql`${marketApiState.consecutiveFailures} + 1`, lastError: error })
    .where(eq(marketApiState.server, server))
    .returning({ n: marketApiState.consecutiveFailures });
  return row?.n ?? 1;
}
