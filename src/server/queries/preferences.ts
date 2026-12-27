import "server-only";
import { eq } from "drizzle-orm";
import { DEFAULT_PREFERENCES } from "@/config/albion";
import { db } from "@/db";
import { userPreferences } from "@/db/schema";

export type Preferences = typeof DEFAULT_PREFERENCES;

export async function getPreferences(userId: string): Promise<Preferences> {
  const [row] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  if (!row) return { ...DEFAULT_PREFERENCES };
  return {
    characterName: row.characterName,
    server: row.server as Preferences["server"],
    craftingCity: row.craftingCity as Preferences["craftingCity"],
    refiningCity: row.refiningCity as Preferences["refiningCity"],
    focusPoints: row.focusPoints,
    isPremium: row.isPremium,
    salesTaxPercent: row.salesTaxPercent,
    setupFeePercent: row.setupFeePercent,
    craftingStationFee: row.craftingStationFee,
    refiningStationFee: row.refiningStationFee,
    prioritizeFocus: row.prioritizeFocus,
    compactTables: row.compactTables,
    pricingMode: row.pricingMode as Preferences["pricingMode"],
  };
}

export async function savePreferences(userId: string, prefs: Preferences) {
  await db
    .insert(userPreferences)
    .values({ userId, ...prefs })
    .onConflictDoUpdate({ target: userPreferences.userId, set: prefs });
}

/** Changes only the price source. Creates the preferences row with defaults if it does not exist. */
export async function setPricingMode(userId: string, pricingMode: Preferences["pricingMode"]) {
  await db
    .insert(userPreferences)
    .values({ userId, pricingMode })
    .onConflictDoUpdate({ target: userPreferences.userId, set: { pricingMode } });
}