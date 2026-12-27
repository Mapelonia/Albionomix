import { SERVER_VALUES, type AlbionServer } from "@/config/albion";

/**
 * Albion Online Data Project (AODP) API hosts, one per game server.
 * Each host serves only its own server's market data.
 */
export const MARKET_API_HOSTS: Record<AlbionServer, string> = {
  americas: "https://west.albion-online-data.com",
  asia: "https://east.albion-online-data.com",
  europe: "https://europe.albion-online-data.com",
};

export { SERVER_VALUES };

/** Locations the AODP API returns by default. "Black Market" only has buy orders. */
export const MARKET_LOCATIONS = [
  "Bridgewatch",
  "Brecilien",
  "Caerleon",
  "Fort Sterling",
  "Lymhurst",
  "Martlock",
  "Thetford",
  "Black Market",
] as const;

export type MarketLocation = (typeof MARKET_LOCATIONS)[number];

export const QUALITIES = [
  { value: 1, label: "Normal" },
  { value: 2, label: "Good" },
  { value: 3, label: "Outstanding" },
  { value: 4, label: "Excellent" },
  { value: 5, label: "Masterpiece" },
] as const;

export const TIERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export const ENCHANTMENTS = [0, 1, 2, 3, 4] as const;

export const MARKET_LIMITS = {
  /** Items matched by one search. The table shows cached rows for all of them. */
  maxSelectedItems: 400,
  /** Items fetched from the API in one refresh. */
  maxFetchItems: 150,
  /** Families (item types) matched by one search, before tier and enchantment expansion. */
  maxFamilies: 25,
  /** API calls in one refresh. */
  maxRequestsPerRefresh: 5,
  /** The API rejects URLs of 4096 characters or more; stay below. */
  maxUrlLength: 3800,
} as const;

export const MARKET_TIMING = {
  /** Do not re-request a price cell that was retrieved more recently than this. */
  minRefreshMs: 5 * 60_000,
  /** Do not re-request a history series more often than this. */
  minHistoryRefreshMs: 30 * 60_000,
  /** Gap between consecutive API calls to one server. Keeps us under 60 requests per minute (limit: 100). */
  requestSpacingMs: 1_000,
  /** How long one refresh may hold the per-server lease. */
  leaseMs: 40_000,
  requestTimeoutMs: 10_000,
  retries: 2,
  /** Used when a 429 carries no usable reset time. */
  defaultBlockMs: 60_000,
  maxBackoffMs: 10 * 60_000,
  baseBackoffMs: 30_000,
} as const;

/** How old an observation can be before the UI calls it out. */
export const FRESHNESS = {
  /** Observed within this window. */
  freshMs: 2 * 3_600_000,
  /** Older than this is shown as stale. */
  staleMs: 24 * 3_600_000,
} as const;

export const HISTORY_DAYS = 30;
