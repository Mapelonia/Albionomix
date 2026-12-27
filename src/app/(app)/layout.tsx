import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/lib/auth/session";
import { SIDEBAR_COOKIE } from "@/lib/layout";
import { isOnboardingComplete } from "@/server/queries/onboarding";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // New accounts finish the first-time setup before they reach any personalized page.
  if (!(await isOnboardingComplete(user.id))) redirect("/onboarding");
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
  return (
    <AppShell user={{ name: user.name, email: user.email }} defaultCollapsed={collapsed}>
      {children}
    </AppShell>
  );
}
