import "server-only";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { marketPriceOverrides as t } from "@/db/schema";
import type { PriceType } from "@/lib/market/pricing";

/**
 * Every function takes the user id and filters by it, so a user can only ever read or change
 * their own prices. Every function that reads prices also takes the server: prices for one
 * Albion server are never used for another.
 */

export type OverrideKey = {
  server: string;
  itemId: string;
  city: string;
  quality: number;
};

export async function listOverrides(userId: string, server: string) {
  return db
    .select()
    .from(t)
    .where(and(eq(t.userId, userId), eq(t.server, server)))
    .orderBy(desc(t.updatedAt));
}

/** Overrides for specific items on one server. Used to price a table of market rows. */
export async function listOverridesForItems(userId: string, server: string, itemIds: string[]) {
  if (itemIds.length === 0) return [];
  return db
    .select()
    .from(t)
    .where(and(eq(t.userId, userId), eq(t.server, server), inArray(t.itemId, itemIds)));
}

export async function overrideExists(userId: string, key: OverrideKey, priceType: PriceType) {
  const [row] = await db
    .select({ id: t.id })
    .from(t)
    .where(and(eq(t.userId, userId), eq(t.server, key.server), eq(t.itemId, key.itemId), eq(t.city, key.city), eq(t.quality, key.quality), eq(t.priceType, priceType)))
    .limit(1);
  return Boolean(row);
}

export async function countOverrides(userId: string) {
  const [row] = await db.select({ total: count() }).from(t).where(eq(t.userId, userId));
  return row?.total ?? 0;
}

/** Adds the price, or updates it when an override with the same identity already exists. */
export async function upsertOverride(userId: string, key: OverrideKey, priceType: PriceType, price: number) {
  await db
    .insert(t)
    .values({ userId, ...key, priceType, price })
    .onConflictDoUpdate({
      target: [t.userId, t.server, t.itemId, t.city, t.quality, t.priceType],
      set: { price },
    });
}

/** Removes one override (sell or buy) of an item, city and quality. */
export async function deleteOverrideOfType(userId: string, key: OverrideKey, priceType: PriceType) {
  await db
    .delete(t)
    .where(
      and(
        eq(t.userId, userId),
        eq(t.server, key.server),
        eq(t.itemId, key.itemId),
        eq(t.city, key.city),
        eq(t.quality, key.quality),
        eq(t.priceType, priceType),
      ),
    );
}

/** Removes both the sell and buy override of one item, city and quality: back to automatic. */
export async function deleteOverridesForKey(userId: string, key: OverrideKey) {
  await db
    .delete(t)
    .where(
      and(
        eq(t.userId, userId),
        eq(t.server, key.server),
        eq(t.itemId, key.itemId),
        eq(t.city, key.city),
        eq(t.quality, key.quality),
      ),
    );
}

/** Removes every override the user has on one server. Other servers are untouched. */
export async function deleteAllOverrides(userId: string, server: string) {
  await db.delete(t).where(and(eq(t.userId, userId), eq(t.server, server)));
}
