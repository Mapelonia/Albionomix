import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { craftingSpecializations, refiningSpecializations } from "@/db/schema";
import type { SpecializationKind, SpecializationLevels } from "@/lib/albion/specializations/types";

const tables = {
  crafting: craftingSpecializations,
  refining: refiningSpecializations,
} as const;

/** Saved levels for one kind. Nodes the user never levelled are absent (level 0). */
export async function getSpecializationLevels(
  userId: string,
  kind: SpecializationKind,
): Promise<SpecializationLevels> {
  const table = tables[kind];
  const rows = await db
    .select({ nodeId: table.nodeId, level: table.level })
    .from(table)
    .where(eq(table.userId, userId));
  return Object.fromEntries(rows.map((r) => [r.nodeId, r.level]));
}

/** Saved levels for both kinds, for calculations that need the whole profile. */
export async function getSpecializationProfile(userId: string): Promise<SpecializationLevels> {
  const [crafting, refining] = await Promise.all([
    getSpecializationLevels(userId, "crafting"),
    getSpecializationLevels(userId, "refining"),
  ]);
  return { ...crafting, ...refining };
}

/**
 * Saves the submitted levels in one transaction. Level 0 removes the row, so only levelled
 * nodes are stored. `levels` must already be validated against the node catalog.
 */
export async function saveSpecializationLevels(
  userId: string,
  kind: SpecializationKind,
  levels: Record<string, number>,
) {
  const table = tables[kind];
  const entries = Object.entries(levels);
  const toSave = entries.filter(([, level]) => level > 0).map(([nodeId, level]) => ({ userId, nodeId, level }));
  const toClear = entries.filter(([, level]) => level === 0).map(([nodeId]) => nodeId);

  const clear = db
    .delete(table)
    .where(and(eq(table.userId, userId), inArray(table.nodeId, toClear.length ? toClear : [""])));

  if (toSave.length === 0) {
    await clear;
    return;
  }

  const upsert = db
    .insert(table)
    .values(toSave)
    .onConflictDoUpdate({
      target: [table.userId, table.nodeId],
      set: { level: sql`excluded.level` },
    });

  await db.batch([upsert, clear]);
}
