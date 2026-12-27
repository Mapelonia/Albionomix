import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardData } from "@/components/dashboard/dashboard-data";
import { DashboardDataSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { DashboardViewFilters } from "@/components/dashboard/view-filters";
import { NewSpecsNotice } from "@/components/specializations/new-specs-notice";
import { PageHeader } from "@/components/shared/page-header";
import { ALBION_SERVERS } from "@/config/albion";
import { requireUser } from "@/lib/auth/session";
import { parseDashboardView } from "@/lib/dashboard/filters";
import { requestTime } from "@/lib/market/freshness";
import { getPreferences } from "@/server/queries/preferences";

export const metadata: Metadata = { title: "Dashboard" };

/** The rankings can trigger no API calls, but reading a large price cache can take a moment. */
export const maxDuration = 30;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const prefs = await getPreferences(user.id);
  const view = parseDashboardView(await searchParams);
  const now = requestTime();
  const firstName = (prefs.characterName ?? user.name ?? "").trim().split(/\s+/)[0];
  const serverLabel = ALBION_SERVERS.find((s) => s.value === prefs.server)?.label ?? prefs.server;

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        description={`${serverLabel} server · crafting in ${prefs.craftingCity} · refining in ${prefs.refiningCity}. Where your Focus earns the most, and how fresh your market data is.`}
      />
      <NewSpecsNotice userId={user.id} />
      <QuickActions />
      <DashboardViewFilters view={view} />
      <Suspense key={JSON.stringify(view)} fallback={<DashboardDataSkeleton />}>
        <DashboardData userId={user.id} prefs={prefs} view={view} now={now} />
      </Suspense>
    </>
  );
}
