import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { calculatorSelections as t } from "@/db/schema";
import type { CalculatorKind } from "@/lib/calculators/common";

/** Every function takes the user id and filters by it. */
export async function getCalculatorSelection(userId: string, kind: CalculatorKind): Promise<Record<string, string> | null> {
  const [row] = await db
    .select({ params: t.params })
    .from(t)
    .where(and(eq(t.userId, userId), eq(t.kind, kind)))
    .limit(1);
  return row?.params ?? null;
}

export async function saveCalculatorSelection(userId: string, kind: CalculatorKind, params: Record<string, string>) {
  await db
    .insert(t)
    .values({ userId, kind, params })
    .onConflictDoUpdate({ target: [t.userId, t.kind], set: { params } });
}

/** Forgets the remembered calculation. Specializations and manual prices are other tables and stay. */
export async function deleteCalculatorSelection(userId: string, kind: CalculatorKind) {
  await db.delete(t).where(and(eq(t.userId, userId), eq(t.kind, kind)));
}
