import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
// Relative import: drizzle-kit does not resolve the "@/" path alias.
import { DEFAULT_PREFERENCES, LIMITS } from "../config/albion";

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** Application users. `passwordHash` is null for users who sign in with an external provider. */
export const users = pgTable("users", {
  id: uuid().primaryKey().defaultRandom(),
  name: text(),
  email: text().notNull().unique(),
  emailVerified: timestamp({ withTimezone: true }),
  image: text(),
  passwordHash: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** External authentication accounts (OAuth). Shape follows the Auth.js adapter schema. */
export const accounts = pgTable(
  "accounts",
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text().notNull(),
    provider: text().notNull(),
    providerAccountId: text().notNull(),
    refresh_token: text(),
    access_token: text(),
    expires_at: integer(),
    token_type: text(),
    scope: text(),
    id_token: text(),
    session_state: text(),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] }), index().on(t.userId)],
);

/**
 * Database sessions. Auth.js cannot use database sessions with the Credentials
 * provider, so the app currently issues signed JWT cookies and this table stays
 * empty. It is kept so database sessions can be enabled with an OAuth provider.
 */
export const sessions = pgTable(
  "sessions",
  {
    sessionToken: text().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [index().on(t.userId)],
);

/** One row per user. A missing row means "use DEFAULT_PREFERENCES". */
export const userPreferences = pgTable(
  "user_preferences",
  {
    userId: uuid()
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    characterName: text(),
    server: text().notNull().default(DEFAULT_PREFERENCES.server),
    craftingCity: text().notNull().default(DEFAULT_PREFERENCES.craftingCity),
    refiningCity: text().notNull().default(DEFAULT_PREFERENCES.refiningCity),
    focusPoints: integer().notNull().default(DEFAULT_PREFERENCES.focusPoints),
    isPremium: boolean().notNull().default(DEFAULT_PREFERENCES.isPremium),
    salesTaxPercent: numeric({ precision: 5, scale: 2, mode: "number" })
      .notNull()
      .default(DEFAULT_PREFERENCES.salesTaxPercent),
    setupFeePercent: numeric({ precision: 5, scale: 2, mode: "number" })
      .notNull()
      .default(DEFAULT_PREFERENCES.setupFeePercent),
    craftingStationFee: integer().notNull().default(DEFAULT_PREFERENCES.craftingStationFee),
    refiningStationFee: integer().notNull().default(DEFAULT_PREFERENCES.refiningStationFee),
    prioritizeFocus: boolean().notNull().default(DEFAULT_PREFERENCES.prioritizeFocus),
    compactTables: boolean().notNull().default(DEFAULT_PREFERENCES.compactTables),
    /** Which prices calculations use: "automatic", "manual" or "hybrid". */
    pricingMode: text().notNull().default(DEFAULT_PREFERENCES.pricingMode),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("user_preferences_pricing_mode", sql`${t.pricingMode} in ('automatic', 'manual', 'hybrid')`),
    check("user_preferences_focus_range", sql`${t.focusPoints} between 0 and ${sql.raw(String(LIMITS.focusMax))}`),
    check("user_preferences_tax_range", sql`${t.salesTaxPercent} between 0 and ${sql.raw(String(LIMITS.percentMax))}`),
    check("user_preferences_setup_range", sql`${t.setupFeePercent} between 0 and ${sql.raw(String(LIMITS.percentMax))}`),
    check("user_preferences_fees_range", sql`${t.craftingStationFee} >= 0 and ${t.refiningStationFee} >= 0`),
  ],
);

/**
 * One row per Destiny Board node a user has levelled. Node ids come from the game data
 * (src/data/albion-specializations.json). Mastery and specialization nodes share the table.
 * Level 0 is not stored. The per-node maximum is enforced by the app; the check below is
 * only a sanity bound.
 */
function specializationTable(name: "crafting_specializations" | "refining_specializations") {
  return pgTable(
    name,
    {
      id: uuid().primaryKey().defaultRandom(),
      userId: uuid()
        .notNull()
        .references(() => users.id, { onDelete: "cascade" }),
      /** Destiny Board node id, for example "CRAFT_SWORDS_SWORD" or "CRAFT_REFINE_ORE_T5". */
      nodeId: text().notNull(),
      level: integer().notNull(),
      updatedAt: updatedAt(),
    },
    (t) => [
      unique(`${name}_user_node_uq`).on(t.userId, t.nodeId),
      check(`${name}_level_range`, sql`${t.level} between 0 and ${sql.raw(String(LIMITS.levelMax))}`),
    ],
  );
}

export const craftingSpecializations = specializationTable("crafting_specializations");
export const refiningSpecializations = specializationTable("refining_specializations");
/** Prices a user entered by hand, taking precedence over market data for that user only. */
export const marketPriceOverrides = pgTable(
  "market_price_overrides",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Albion server the price applies to. Prices never carry over to another server. */
    server: text().notNull(),
    /** Albion item unique name, for example "T5_METALBAR" or "T4_MAIN_SWORD@2". */
    itemId: text().notNull(),
    city: text().notNull(),
    quality: integer().notNull(),
    /** "sell" overrides the lowest sell order, "buy" the highest buy order. */
    priceType: text().notNull(),
    price: integer().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("market_price_overrides_identity_uq").on(t.userId, t.server, t.itemId, t.city, t.quality, t.priceType),
    index("market_price_overrides_user_server_idx").on(t.userId, t.server),
    check("market_price_overrides_price_positive", sql`${t.price} > 0`),
    check("market_price_overrides_quality_range", sql`${t.quality} between 1 and 5`),
    check("market_price_overrides_type", sql`${t.priceType} in ('sell', 'buy')`),
    check("market_price_overrides_server", sql`${t.server} in ('americas', 'asia', 'europe')`),
  ],
);

/* ------------------------------------------------------------------------------------------
 * Market data cache (Albion Online Data Project). Shared public data, not user-owned.
 * Prices are player-submitted observations; `*_at` is when the game client observed the order,
 * `fetched_at` is when Albionomix retrieved it. A null price means "no order observed".
 * ---------------------------------------------------------------------------------------- */

const silver = (name: string) => bigint(name, { mode: "number" });
const observedAt = (name: string) => timestamp(name, { withTimezone: true });

export const marketPrices = pgTable(
  "market_prices",
  {
    server: text().notNull(),
    itemId: text().notNull(),
    city: text().notNull(),
    quality: integer().notNull(),
    sellPriceMin: silver("sell_price_min"),
    sellPriceMinAt: observedAt("sell_price_min_at"),
    sellPriceMax: silver("sell_price_max"),
    sellPriceMaxAt: observedAt("sell_price_max_at"),
    buyPriceMin: silver("buy_price_min"),
    buyPriceMinAt: observedAt("buy_price_min_at"),
    buyPriceMax: silver("buy_price_max"),
    buyPriceMaxAt: observedAt("buy_price_max_at"),
    fetchedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.server, t.itemId, t.city, t.quality] }),
    index("market_prices_server_item_idx").on(t.server, t.itemId),
    index("market_prices_server_fetched_idx").on(t.server, t.fetchedAt),
    // The optimizer and dashboard read one quality for a whole server.
    index("market_prices_server_quality_idx").on(t.server, t.quality),
  ],
);

/** Daily (24h) average sell price per item, city and quality. Based on sell orders only. */
export const marketPriceHistory = pgTable(
  "market_price_history",
  {
    server: text().notNull(),
    itemId: text().notNull(),
    city: text().notNull(),
    quality: integer().notNull(),
    timeScale: integer().notNull(),
    bucketAt: timestamp({ withTimezone: true }).notNull(),
    itemCount: bigint({ mode: "number" }).notNull(),
    avgPrice: silver("avg_price").notNull(),
    fetchedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.server, t.itemId, t.city, t.quality, t.timeScale, t.bucketAt] })],
);

/** Records each history request, including ones that returned no data, to avoid repeat calls. */
export const marketHistoryFetches = pgTable(
  "market_history_fetches",
  {
    server: text().notNull(),
    itemId: text().notNull(),
    city: text().notNull(),
    quality: integer().notNull(),
    timeScale: integer().notNull(),
    fetchedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    pointCount: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.server, t.itemId, t.city, t.quality, t.timeScale] })],
);

/**
 * Per-API-server coordination, shared by all app instances:
 * - blocked_until: set after HTTP 429 (until RateLimit-Reset) or repeated failures (backoff)
 * - lease_until:   one refresh at a time per server, so request spacing holds across instances
 * - last_request_at: enforces the gap between consecutive API calls
 */
/**
 * Fixed-window counters for throttling: failed logins, sign-ups and market refreshes. The key says
 * what is counted (for example "login:email:<hash>"). Shared by all app instances through the
 * database, so the limits hold on serverless.
 */
/**
 * One row per user who has finished the first-time setup. A missing row means onboarding is still
 * to do. Existing users get a row from the migration, so only new accounts see the setup.
 */
export const userOnboarding = pgTable("user_onboarding", {
  userId: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  completedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  /**
   * Version of the specialization list the user has seen. Existing users stay at 1 and get a notice about
   * new specializations. Completing onboarding or saving specializations sets the current version.
   */
  specsVersion: integer().notNull().default(1),
});

/**
 * The last calculation a user made in the crafting or refining calculator, so the page can restore
 * it. `params` holds the form values as the page address would (strings), checked again on read.
 */
export const calculatorSelections = pgTable(
  "calculator_selections",
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text().notNull(),
    params: jsonb().$type<Record<string, string>>().notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.kind] }), check("calculator_selections_kind", sql`${t.kind} in ('crafting', 'refining', 'animals')`)],
);
export const rateLimits = pgTable("rate_limits", {
  key: text().primaryKey(),
  count: integer().notNull(),
  windowStart: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const marketApiState = pgTable("market_api_state", {
  server: text().primaryKey(),
  blockedUntil: timestamp({ withTimezone: true }),
  blockReason: text(),
  leaseUntil: timestamp({ withTimezone: true }),
  lastRequestAt: timestamp({ withTimezone: true }),
  lastSuccessAt: timestamp({ withTimezone: true }),
  lastError: text(),
  consecutiveFailures: integer().notNull().default(0),
});

export type MarketPriceRow = typeof marketPrices.$inferSelect;
export type MarketHistoryRow = typeof marketPriceHistory.$inferSelect;
export type MarketApiState = typeof marketApiState.$inferSelect;
export type User = typeof users.$inferSelect;
export type UserPreferencesRow = typeof userPreferences.$inferSelect;
export type MarketPriceOverride = typeof marketPriceOverrides.$inferSelect;
