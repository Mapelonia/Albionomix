import "server-only";
import { and, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { userOnboarding, users } from "@/db/schema";
import { CURRENT_SPECS_VERSION } from "@/lib/albion/specializations/version";

/** True once the user has finished the first-time setup. */
export async function isOnboardingComplete(userId: string): Promise<boolean> {
  const [row] = await db.select({ userId: userOnboarding.userId }).from(userOnboarding).where(eq(userOnboarding.userId, userId)).limit(1);
  return Boolean(row);
}

/** Marks the setup as done. Safe to call again. */
export async function markOnboardingComplete(userId: string) {
  await db.insert(userOnboarding).values({ userId, specsVersion: CURRENT_SPECS_VERSION }).onConflictDoNothing();
}
/** True when the user finished setup before the newest specializations were added and has not seen the notice. */
export async function hasNewSpecializations(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ v: userOnboarding.specsVersion })
    .from(userOnboarding)
    .where(and(eq(userOnboarding.userId, userId), lt(userOnboarding.specsVersion, CURRENT_SPECS_VERSION)))
    .limit(1);
  return Boolean(row);
}
/** Marks the newest specializations as seen. Safe to call again. */
export async function acknowledgeNewSpecializations(userId: string) {
  await db
    .update(userOnboarding)
    .set({ specsVersion: CURRENT_SPECS_VERSION })
    .where(and(eq(userOnboarding.userId, userId), lt(userOnboarding.specsVersion, CURRENT_SPECS_VERSION)));
}

/**
 * True when the account still exists. A sign-in cookie stays valid for days, so it can outlive its
 * account, for example after the account was deleted or a development database was reset.
 */
export async function accountExists(userId: string): Promise<boolean> {
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
  return Boolean(row);
}
