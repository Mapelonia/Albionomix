import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { errorState, type ActionState } from "@/lib/action-state";
import { rateLimitHit, rateLimitPeek, rateLimitReset } from "@/server/queries/rate-limit";

/** Throttling rules. Counts are per fixed window. See docs/SECURITY.md. */
export const POLICY = {
  /** Failed sign-ins for one email address, whoever tries. Stops password guessing. */
  loginFailuresPerEmail: { limit: 5, windowMs: 15 * 60_000 },
  /** Sign-in attempts from one network address. Stops one machine trying many emails. */
  loginAttemptsPerIp: { limit: 60, windowMs: 15 * 60_000 },
  /** Accounts created from one network address. */
  registerPerIp: { limit: 10, windowMs: 60 * 60_000 },
  /** Price and history retrievals that can reach the market API, per user. */
  marketActionsPerUser: { limit: 30, windowMs: 10 * 60_000 },
} as const;

type Rule = { limit: number; windowMs: number };

/** Best guess at the caller's address. Vercel sets these headers; they cannot be spoofed there. */
export function ipFromHeaders(h: Pick<Headers, "get">): string {
  const forwarded = h.get("x-vercel-forwarded-for") ?? h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "";
  return forwarded.split(",")[0]?.trim() || "unknown";
}

export async function currentIp(): Promise<string> {
  return ipFromHeaders(await headers());
}

/** Emails are hashed so the table never holds addresses. */
export const emailKey = (email: string) => `login:email:${createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32)}`;

const minutes = (ms: number) => Math.max(1, Math.ceil(ms / 60_000));

/** Counts one event and says whether it is still within the rule. */
export async function withinLimit(key: string, rule: Rule): Promise<boolean> {
  const { count } = await rateLimitHit(key, rule.windowMs);
  return count <= rule.limit;
}

/** True when too many failed sign-ins were recorded for this email. Does not count anything. */
export async function loginLocked(email: string): Promise<boolean> {
  const { count } = await rateLimitPeek(emailKey(email), POLICY.loginFailuresPerEmail.windowMs);
  return count >= POLICY.loginFailuresPerEmail.limit;
}

export const recordLoginFailure = (email: string) => rateLimitHit(emailKey(email), POLICY.loginFailuresPerEmail.windowMs);
export const clearLoginFailures = (email: string) => rateLimitReset(emailKey(email));

export const lockedMessage = `Too many failed sign-ins. Try again in ${minutes(POLICY.loginFailuresPerEmail.windowMs)} minutes.`;

/**
 * Guard for actions that can reach the market API. Returns an error state to send back, or null
 * when the user may go ahead.
 */
export async function limitMarketAction(userId: string): Promise<ActionState | null> {
  const ok = await withinLimit(`market:user:${userId}`, POLICY.marketActionsPerUser);
  return ok ? null : errorState("You are retrieving prices too often. Wait a few minutes and try again.");
}
