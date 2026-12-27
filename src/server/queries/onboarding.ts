import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userOnboarding, users } from "@/db/schema";

/** True once the user has finished the first-time setup. */
export async function isOnboardingComplete(userId: string): Promise<boolean> {
  const [row] = await db.select({ userId: userOnboarding.userId }).from(userOnboarding).where(eq(userOnboarding.userId, userId)).limit(1);
  return Boolean(row);
}

/** Marks the setup as done. Safe to call again. */
export async function markOnboardingComplete(userId: string) {
  await db.insert(userOnboarding).values({ userId }).onConflictDoNothing();
}

/**
 * True when the account still exists. A sign-in cookie stays valid for days, so it can outlive its
 * account, for example after the account was deleted or a development database was reset.
 */
export async function accountExists(userId: string): Promise<boolean> {
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
  return Boolean(row);
}
