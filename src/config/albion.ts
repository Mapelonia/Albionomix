/** Albion Online domain constants shared by validation, database defaults and UI. */

export const ALBION_SERVERS = [
  { value: "americas", label: "Americas" },
  { value: "asia", label: "Asia" },
  { value: "europe", label: "Europe" },
] as const;

export type AlbionServer = (typeof ALBION_SERVERS)[number]["value"];
export const SERVER_VALUES = ALBION_SERVERS.map((s) => s.value) as [AlbionServer, ...AlbionServer[]];

export const ALBION_CITIES = [
  "Bridgewatch",
  "Brecilien",
  "Caerleon",
  "Fort Sterling",
  "Lymhurst",
  "Martlock",
  "Thetford",
] as const;

export type AlbionCity = (typeof ALBION_CITIES)[number];

export const LIMITS = {
  focusMax: 30_000,
  percentMax: 30,
  stationFeeMax: 100_000,
  /** Sanity bound for stored levels. The real maximum is per node (see lib/albion/specializations). */
  levelMax: 100,
  priceMax: 2_000_000_000,
  overridesPerUser: 500,
} as const;

/** Values used when a user has not saved preferences yet. Also the database column defaults. */
export const DEFAULT_PREFERENCES = {
  characterName: null as string | null,
  server: "europe" as AlbionServer,
  craftingCity: "Martlock" as AlbionCity,
  refiningCity: "Fort Sterling" as AlbionCity,
  focusPoints: 10_000,
  isPremium: true,
  salesTaxPercent: 4,
  setupFeePercent: 2.5,
  craftingStationFee: 0,
  refiningStationFee: 0,
  prioritizeFocus: true,
  compactTables: false,
  pricingMode: "hybrid" as "automatic" | "manual" | "hybrid",
};
