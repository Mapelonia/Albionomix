import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

export type SessionUser = { id: string; name: string | null; email: string };

/**
 * Returns the signed-in user or redirects to /login. The id always comes from the
 * verified session, never from request input. Call this at the top of every
 * protected page, query and server action.
 */
export const requireUser = cache(async (): Promise<SessionUser> => {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.email) redirect("/login");
  return { id: user.id, name: user.name ?? null, email: user.email };
});
