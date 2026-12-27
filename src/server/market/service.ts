import "server-only";
import type { AlbionServer } from "@/config/albion";
import { HISTORY_DAYS, MARKET_LIMITS, MARKET_LOCATIONS, MARKET_TIMING } from "@/config/market";
import { describeItem } from "@/lib/albion/items";
import { logError } from "@/lib/log";
import {
  AodpError,
  batchItemIds,
  fetchHistory,
  fetchPrices,
  type FetchLike,
} from "@/server/market/aodp-client";
import {
  getApiState,
  getFetchedAt,
  getHistory,
  markRequestSent,
  recordBlocked,
  recordFailure,
  recordSuccess,
  releaseLease,
  saveHistory,
  tryAcquireLease,
  upsertPrices,
} from "@/server/queries/market";

export type RefreshStatus =
  | "ok" // everything requested was retrieved
  | "partial" // some requests succeeded before a failure
  | "nothing_to_do" // all requested prices were retrieved recently
  | "blocked" // waiting out a rate limit or backoff; no request was made
  | "busy" // another refresh is running
  | "rate_limited" // the API answered 429 during this refresh
  | "error"; // network or service failure

export type RefreshResult = {
  status: RefreshStatus;
  message: string;
  /** Items actually requested from the API. */
  fetchedItems: number;
  /** Items skipped because their cached prices are recent. */
  skippedFresh: number;
  /** Items left out because of per-refresh limits. */
  deferred: number;
  requests: number;
  retryAt?: Date;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function waitText(until: Date, now = Date.now()) {
  const s = Math.max(1, Math.ceil((until.getTime() - now) / 1000));
  return s < 90 ? `${s} seconds` : `${Math.ceil(s / 60)} minutes`;
}

/** Exponential backoff after repeated failures, so a down service is not hammered. */
function backoffMs(failures: number) {
  return Math.min(MARKET_TIMING.baseBackoffMs * 2 ** Math.max(0, failures - 1), MARKET_TIMING.maxBackoffMs);
}

/**
 * Handles a failed API call: stores a block after 429 or repeated failures, and builds the
 * result shown to the user.
 */
async function handleFailure(server: AlbionServer, error: unknown, base: Omit<RefreshResult, "status" | "message">): Promise<RefreshResult> {
  const partial = base.requests > 1 && base.fetchedItems > 0;
  if (error instanceof AodpError && error.kind === "rate_limited") {
    const retryAt = error.retryAt ?? new Date(Date.now() + MARKET_TIMING.defaultBlockMs);
    await recordBlocked(server, retryAt, "rate_limit", "HTTP 429");
    return {
      ...base,
      status: "rate_limited",
      retryAt,
      message: `The market data service is rate limiting requests. Try again in ${waitText(retryAt)}. Cached prices are still shown.`,
    };
  }
  if (!(error instanceof AodpError)) {
    // Not the market service's fault (for example our own database failed). Do not count it as an
    // outage and do not pause requests.
    logError("market.refresh", error);
    return { ...base, status: "error", message: "Could not store the retrieved prices. Please try again." };
  }
  const detail = error.message;
  const failures = await recordFailure(server, detail);
  // One failure may be a blip. From the second in a row, pause requests.
  let retryAt: Date | undefined;
  if (failures >= 2) {
    retryAt = new Date(Date.now() + backoffMs(failures));
    await recordBlocked(server, retryAt, "backoff", detail);
  }
  return {
    ...base,
    status: partial ? "partial" : "error",
    retryAt,
    message: `${detail} Cached prices are still shown.${retryAt ? ` Retrying is paused for ${waitText(retryAt)}.` : ""}`,
  };
}

/**
 * Retrieves current prices for `itemIds` from the Albion Online Data Project and stores them.
 * Only items whose cached prices are missing or older than the minimum refresh interval are
 * requested, in as few requests as the URL length allows.
 */
export async function refreshPrices(
  server: AlbionServer,
  itemIds: string[],
  options: { cities: string[] | null; quality: number | null; fetchImpl?: FetchLike },
): Promise<RefreshResult> {
  const empty = { fetchedItems: 0, skippedFresh: 0, deferred: 0, requests: 0 };
  const cities = options.cities?.length ? options.cities : [...MARKET_LOCATIONS];

  // 1. Respect any block that is still in force. No request is made.
  const state = await getApiState(server);
  if (state?.blockedUntil && state.blockedUntil.getTime() > Date.now()) {
    return {
      ...empty,
      status: "blocked",
      retryAt: state.blockedUntil,
      message:
        state.blockReason === "rate_limit"
          ? `The market data service asked us to slow down. Requests resume in ${waitText(state.blockedUntil)}. Cached prices are still shown.`
          : `The market data service is not responding well. Requests resume in ${waitText(state.blockedUntil)}. Cached prices are still shown.`,
    };
  }

  // 2. Find the items that need fetching: any expected price cell missing or old.
  const now = Date.now();
  const fetchedAt = await getFetchedAt(server, itemIds, cities);
  const needs = (id: string) => {
    const qualities = options.quality ? [options.quality] : describeItem(id).hasQuality ? [1, 2, 3, 4, 5] : [1];
    return cities.some((city) =>
      qualities.some((q) => {
        const t = fetchedAt.get(`${id}|${city}|${q}`);
        return !t || now - t.getTime() >= MARKET_TIMING.minRefreshMs;
      }),
    );
  };
  const stale = itemIds.filter(needs);
  const skippedFresh = itemIds.length - stale.length;
  if (stale.length === 0) {
    return {
      ...empty,
      skippedFresh,
      status: "nothing_to_do",
      message: "Prices for these items were retrieved less than 5 minutes ago. Showing the cached prices.",
    };
  }

  const capped = stale.slice(0, MARKET_LIMITS.maxFetchItems);

  // 3. Items with quality variants need all qualities (or the chosen one); the rest only Normal.
  const withQuality = capped.filter((id) => describeItem(id).hasQuality || options.quality);
  const withoutQuality = capped.filter((id) => !withQuality.includes(id));
  const qualityList = options.quality ? [options.quality] : [1, 2, 3, 4, 5];
  const plan = [
    ...batchItemIds(server, withQuality, cities, qualityList).map((ids) => ({ ids, qualities: qualityList })),
    ...batchItemIds(server, withoutQuality, cities, [1]).map((ids) => ({ ids, qualities: [1] })),
  ];
  const requestPlan = plan.slice(0, MARKET_LIMITS.maxRequestsPerRefresh);
  const plannedItems = requestPlan.reduce((n, p) => n + p.ids.length, 0);
  const deferred = stale.length - plannedItems;

  // 4. One refresh at a time per server, across all instances.
  if (!(await tryAcquireLease(server))) {
    return {
      ...empty,
      skippedFresh,
      status: "busy",
      message: "Another price refresh is already running. Try again in a few seconds.",
    };
  }

  let requests = 0;
  let fetched = 0;
  const progress = () => ({ fetchedItems: fetched, skippedFresh, deferred, requests });
  try {
    for (const batch of requestPlan) {
      // Keep a gap between requests, including ones sent by an earlier refresh.
      const last = (await getApiState(server))?.lastRequestAt?.getTime() ?? 0;
      const wait = last + MARKET_TIMING.requestSpacingMs - Date.now();
      if (wait > 0) await sleep(Math.min(wait, MARKET_TIMING.requestSpacingMs));

      requests++;
      await markRequestSent(server, new Date());
      const { rows } = await fetchPrices(server, batch.ids, cities, batch.qualities, { fetchImpl: options.fetchImpl });
      await upsertPrices(server, rows, new Date());
      await recordSuccess(server, new Date());
      fetched += batch.ids.length;
    }
  } catch (e) {
    return await handleFailure(server, e, progress());
  } finally {
    await releaseLease(server);
  }

  return {
    ...progress(),
    status: deferred > 0 ? "partial" : "ok",
    message:
      deferred > 0
        ? `Retrieved prices for ${fetched} items. ${deferred} more were not requested to stay within API limits. Narrow the search or refresh again.`
        : `Retrieved prices for ${fetched} item${fetched === 1 ? "" : "s"}.`,
  };
}

export type HistoryRefreshResult = { status: "ok" | "cached" | "blocked" | "busy" | "rate_limited" | "error"; message: string };

/** Retrieves daily history for one item, city and quality, unless it was fetched recently. */
export async function refreshHistory(
  server: AlbionServer,
  key: { itemId: string; city: string; quality: number },
  fetchImpl?: FetchLike,
): Promise<HistoryRefreshResult> {
  const existing = await getHistory(server, key.itemId, key.city, key.quality);
  if (existing.fetchedAt && Date.now() - existing.fetchedAt.getTime() < MARKET_TIMING.minHistoryRefreshMs) {
    return { status: "cached", message: "History was retrieved less than 30 minutes ago." };
  }

  const state = await getApiState(server);
  if (state?.blockedUntil && state.blockedUntil.getTime() > Date.now()) {
    return { status: "blocked", message: `Requests to the market data service are paused for ${waitText(state.blockedUntil)}.` };
  }
  if (!(await tryAcquireLease(server))) {
    return { status: "busy", message: "Another refresh is already running. Try again in a few seconds." };
  }

  try {
    await markRequestSent(server, new Date());
    const points = await fetchHistory(server, key.itemId, [key.city], [key.quality], HISTORY_DAYS, { fetchImpl });
    await saveHistory(server, key, points, new Date());
    await recordSuccess(server, new Date());
    return {
      status: "ok",
      message: points.length ? `Retrieved ${points.length} daily points.` : "The service has no history for this item, city and quality.",
    };
  } catch (e) {
    const r = await handleFailure(server, e, { fetchedItems: 0, skippedFresh: 0, deferred: 0, requests: 1 });
    return { status: r.status === "rate_limited" ? "rate_limited" : "error", message: r.message };
  } finally {
    await releaseLease(server);
  }
}
