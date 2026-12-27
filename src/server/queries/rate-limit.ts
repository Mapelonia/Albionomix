import "server-only";
import { eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

const windowExpired = (windowMs: number) => sql`${rateLimits.windowStart} < now() - ${windowMs} * interval '1 millisecond'`;

/**
 * Counts one event for `key` in a fixed window and returns the count so far. The window starts at
 * the first event and resets once `windowMs` has passed. One atomic statement, so concurrent
 * requests on different instances cannot undercount.
 */
export async function rateLimitHit(key: string, windowMs: number): Promise<{ count: number; windowStart: Date }> {
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1 })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${windowExpired(windowMs)} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        windowStart: sql`CASE WHEN ${windowExpired(windowMs)} THEN now() ELSE ${rateLimits.windowStart} END`,
      },
    })
    .returning({ count: rateLimits.count, windowStart: rateLimits.windowStart });

  // Old rows are useless; clear them now and then instead of running a separate job.
  if (Math.random() < 0.02) {
    await db.delete(rateLimits).where(lt(rateLimits.windowStart, sql`now() - interval '2 days'`)).catch(() => {});
  }
  return row;
}

/** The count in the current window without counting anything. 0 when the window has passed. */
export async function rateLimitPeek(key: string, windowMs: number): Promise<{ count: number; windowStart: Date | null }> {
  const [row] = await db
    .select({ count: rateLimits.count, windowStart: rateLimits.windowStart, expired: sql<boolean>`${windowExpired(windowMs)}` })
    .from(rateLimits)
    .where(eq(rateLimits.key, key))
    .limit(1);
  if (!row || row.expired) return { count: 0, windowStart: null };
  return { count: row.count, windowStart: row.windowStart };
}

export async function rateLimitReset(key: string): Promise<void> {
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
}
