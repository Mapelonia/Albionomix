import "server-only";
import { z } from "zod";
import type { AlbionServer } from "@/config/albion";
import { MARKET_API_HOSTS, MARKET_LIMITS, MARKET_TIMING } from "@/config/market";
import { parseAodpDate } from "@/lib/market/freshness";

/**
 * Thin client for the Albion Online Data Project API. It knows nothing about the database.
 *
 * Rules from the API docs (https://<host>/api-docs):
 *  - 100 requests/minute and 300 per 5 minutes per IP; the caller spaces requests apart.
 *  - Requests must accept gzip/deflate/br/zstd or they are limited to 1 request per 5 minutes.
 *  - HTTP 429 carries RateLimit-Reset (epoch seconds). Callers must stop until then.
 *  - Combine many items and locations in one request; keep the URL under 4096 characters.
 */

export type AodpErrorKind =
  | "rate_limited" // HTTP 429
  | "unavailable" // HTTP 5xx, or other unexpected status
  | "network" // DNS, connection reset, offline
  | "timeout"
  | "bad_response"; // 200 with a body we cannot read

export class AodpError extends Error {
  constructor(
    readonly kind: AodpErrorKind,
    message: string,
    readonly status?: number,
    /** For rate_limited: the earliest time requests may resume. */
    readonly retryAt?: Date,
  ) {
    super(message);
    this.name = "AodpError";
  }
}

export type FetchLike = typeof fetch;

export type PriceRow = {
  itemId: string;
  city: string;
  quality: number;
  sellPriceMin: number | null;
  sellPriceMinAt: Date | null;
  sellPriceMax: number | null;
  sellPriceMaxAt: Date | null;
  buyPriceMin: number | null;
  buyPriceMinAt: Date | null;
  buyPriceMax: number | null;
  buyPriceMaxAt: Date | null;
};

export type HistoryPoint = { itemId: string; city: string; quality: number; at: Date; itemCount: number; avgPrice: number };

const priceRowSchema = z.object({
  item_id: z.string(),
  city: z.string(),
  quality: z.number().int().min(0).max(5),
  sell_price_min: z.number().nonnegative(),
  sell_price_min_date: z.string(),
  sell_price_max: z.number().nonnegative(),
  sell_price_max_date: z.string(),
  buy_price_min: z.number().nonnegative(),
  buy_price_min_date: z.string(),
  buy_price_max: z.number().nonnegative(),
  buy_price_max_date: z.string(),
});

const historySchema = z.object({
  location: z.string(),
  item_id: z.string(),
  quality: z.number().int().min(0).max(5),
  data: z.array(z.object({ item_count: z.number(), avg_price: z.number(), timestamp: z.string() })),
});

/** 0 means "no order observed". A price only counts if it has a real observation time. */
const price = (value: number, date: string): [number | null, Date | null] => {
  const at = parseAodpDate(date);
  return value > 0 && at ? [value, at] : [null, null];
};

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function parseRetryAt(res: Response, now = Date.now()): Date {
  const reset = Number(res.headers.get("RateLimit-Reset"));
  // RateLimit-Reset is epoch seconds per the docs; tolerate "seconds from now" too.
  if (Number.isFinite(reset) && reset > 0) {
    const ms = reset > 1e9 ? reset * 1000 : now + reset * 1000;
    return new Date(Math.max(ms, now + 1000));
  }
  const retryAfter = res.headers.get("Retry-After");
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (Number.isFinite(secs)) return new Date(now + secs * 1000);
    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return new Date(Math.max(date, now + 1000));
  }
  return new Date(now + MARKET_TIMING.defaultBlockMs);
}

type GetOptions = { fetchImpl?: FetchLike; signal?: AbortSignal };

/** One GET with compression, a timeout, and retries for transient failures. Never retries a 429. */
async function getJson(url: string, { fetchImpl = fetch, signal }: GetOptions): Promise<unknown> {
  let lastError: AodpError | undefined;
  for (let attempt = 0; attempt <= MARKET_TIMING.retries; attempt++) {
    if (attempt > 0) await sleep(500 * 2 ** (attempt - 1));
    try {
      const res = await fetchImpl(url, {
        headers: { Accept: "application/json", "Accept-Encoding": "gzip, deflate, br" },
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(MARKET_TIMING.requestTimeoutMs)])
          : AbortSignal.timeout(MARKET_TIMING.requestTimeoutMs),
        cache: "no-store",
      });
      if (res.status === 429) {
        const retryAt = parseRetryAt(res);
        throw new AodpError("rate_limited", "The market data service is rate limiting requests.", 429, retryAt);
      }
      if (res.status >= 500) {
        lastError = new AodpError("unavailable", `The market data service returned HTTP ${res.status}.`, res.status);
        continue;
      }
      if (!res.ok) {
        throw new AodpError("unavailable", `The market data service returned HTTP ${res.status}.`, res.status);
      }
      try {
        return await res.json();
      } catch {
        throw new AodpError("bad_response", "The market data service returned an unreadable response.", res.status);
      }
    } catch (e) {
      if (e instanceof AodpError) {
        if (e.kind === "rate_limited" || e.kind === "bad_response" || (e.kind === "unavailable" && (e.status ?? 0) < 500)) throw e;
        lastError = e;
        continue;
      }
      const name = e instanceof Error ? e.name : "";
      lastError =
        name === "TimeoutError" || name === "AbortError"
          ? new AodpError("timeout", "The market data service did not respond in time.")
          : new AodpError("network", "Could not reach the market data service.");
    }
  }
  throw lastError ?? new AodpError("network", "Could not reach the market data service.");
}

function pricesUrl(server: AlbionServer, ids: string[], locations: readonly string[], qualities: readonly number[]) {
  const q = new URLSearchParams();
  if (locations.length) q.set("locations", locations.join(","));
  if (qualities.length) q.set("qualities", qualities.join(","));
  const path = ids.map(encodeURIComponent).join(",");
  return `${MARKET_API_HOSTS[server]}/api/v2/stats/prices/${path}.json?${q.toString()}`;
}

/**
 * Splits item ids into groups whose request URL stays under the length limit.
 * Locations and qualities go in every request, so they count against the limit.
 */
export function batchItemIds(
  server: AlbionServer,
  ids: readonly string[],
  locations: readonly string[],
  qualities: readonly number[],
  maxUrlLength: number = MARKET_LIMITS.maxUrlLength,
): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  for (const id of ids) {
    const next = [...current, id];
    if (current.length > 0 && pricesUrl(server, next, locations, qualities).length > maxUrlLength) {
      batches.push(current);
      current = [id];
    } else {
      current = next;
    }
  }
  if (current.length) batches.push(current);
  return batches;
}

/** One request. `itemIds` must already fit in one URL (see batchItemIds). */
export async function fetchPrices(
  server: AlbionServer,
  itemIds: string[],
  locations: readonly string[],
  qualities: readonly number[],
  options: GetOptions = {},
): Promise<{ rows: PriceRow[]; skipped: number }> {
  const url = pricesUrl(server, itemIds, locations, qualities);
  if (url.length > 4000) throw new AodpError("bad_response", "Request too large.");
  const body = await getJson(url, options);
  if (!Array.isArray(body)) throw new AodpError("bad_response", "The market data service returned an unexpected response.");

  const rows: PriceRow[] = [];
  let skipped = 0;
  for (const raw of body) {
    const r = priceRowSchema.safeParse(raw);
    if (!r.success) {
      skipped++;
      continue;
    }
    const d = r.data;
    const [sellPriceMin, sellPriceMinAt] = price(d.sell_price_min, d.sell_price_min_date);
    const [sellPriceMax, sellPriceMaxAt] = price(d.sell_price_max, d.sell_price_max_date);
    const [buyPriceMin, buyPriceMinAt] = price(d.buy_price_min, d.buy_price_min_date);
    const [buyPriceMax, buyPriceMaxAt] = price(d.buy_price_max, d.buy_price_max_date);
    rows.push({
      itemId: d.item_id,
      city: d.city,
      quality: d.quality,
      sellPriceMin, sellPriceMinAt, sellPriceMax, sellPriceMaxAt,
      buyPriceMin, buyPriceMinAt, buyPriceMax, buyPriceMaxAt,
    });
  }
  if (body.length > 0 && rows.length === 0) throw new AodpError("bad_response", "The market data service returned an unexpected response.");
  return { rows, skipped };
}

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** Daily history (time-scale 24) for one item. Based on sell orders only. */
export async function fetchHistory(
  server: AlbionServer,
  itemId: string,
  locations: readonly string[],
  qualities: readonly number[],
  days: number,
  options: GetOptions = {},
): Promise<HistoryPoint[]> {
  const end = new Date();
  const start = new Date(end.getTime() - days * 86_400_000);
  const q = new URLSearchParams({ "time-scale": "24", date: isoDate(start), end_date: isoDate(end) });
  if (locations.length) q.set("locations", locations.join(","));
  if (qualities.length) q.set("qualities", qualities.join(","));
  const url = `${MARKET_API_HOSTS[server]}/api/v2/stats/history/${encodeURIComponent(itemId)}.json?${q.toString()}`;

  const body = await getJson(url, options);
  if (!Array.isArray(body)) throw new AodpError("bad_response", "The market data service returned an unexpected response.");

  const points: HistoryPoint[] = [];
  for (const raw of body) {
    const r = historySchema.safeParse(raw);
    if (!r.success) continue;
    for (const p of r.data.data) {
      const at = parseAodpDate(p.timestamp);
      if (at && p.avg_price > 0) {
        points.push({ itemId: r.data.item_id, city: r.data.location, quality: r.data.quality, at, itemCount: p.item_count, avgPrice: p.avg_price });
      }
    }
  }
  return points;
}
