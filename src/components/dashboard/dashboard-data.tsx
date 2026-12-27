import Link from "next/link";
import { Info } from "lucide-react";
import { logError } from "@/lib/log";
import { DashboardDataError } from "@/components/dashboard/dashboard-error";
import { FocusOverview } from "@/components/dashboard/focus-overview";
import { MarketInfoCard } from "@/components/dashboard/market-info";
import { OpportunityList } from "@/components/dashboard/opportunity-list";
import type { DashboardView } from "@/lib/dashboard/filters";
import { dashboardFilters, dashboardQuery } from "@/lib/dashboard/filters";
import { summarize } from "@/lib/dashboard/summary";
import { freshnessOf } from "@/lib/market/freshness";
import type { OptimizerResult } from "@/lib/optimizer/types";
import { optimizerQuery } from "@/lib/optimizer/filters";
import { runOptimizerMany, type OptimizerPrefs } from "@/server/optimizer/run";
import { getApiState } from "@/server/queries/market";
import { getCacheStats } from "@/server/queries/market";
import type { AlbionServer } from "@/config/albion";

const LIST_SIZE = 5;

type Prefs = OptimizerPrefs & { server: AlbionServer; focusPoints: number };

function link(href: string, text: string) {
  return (
    <Link href={href} className="underline underline-offset-4 hover:text-foreground">
      {text}
    </Link>
  );
}

/** Says why a list is empty and what would fill it. */
function emptyReason(
  r: OptimizerResult,
  ctx: { prefs: Prefs; view: DashboardView; cachedRows: number; activity: "crafting" | "refining" },
): React.ReactNode {
  const { prefs, view, cachedRows, activity } = ctx;
  if (prefs.focusPoints <= 0) {
    return <>You have no Focus Points saved. {link("/settings", "Set your available Focus Points")} to rank opportunities.</>;
  }
  if (view.query || view.tier !== null) {
    return <>Nothing matches your search or tier. Clear them to see everything.</>;
  }
  if (cachedRows === 0) {
    return <>No prices are cached for this server yet. Use the button under Market information to get them.</>;
  }
  if (r.considered === 0 && r.excluded.focusTooLow + r.excluded.invalidFocus > 0) {
    return <>Your {prefs.focusPoints.toLocaleString("en-US")} Focus does not cover a single {activity === "crafting" ? "craft" : "refine"} of anything. Raise it in Account Settings.</>;
  }
  if (r.excluded.missingPrices + r.excluded.stalePrices > 0) {
    return <>Prices are missing or too old for every option in your cities. See Market information below.</>;
  }
  return <>No profitable {activity} opportunities with the prices we have. Try the {link("/focus-optimizer", "Focus Optimizer")} with other cities.</>;
}

/**
 * The parts of the dashboard that need the rankings. Rendered inside Suspense so the account
 * overview and quick actions appear immediately. If loading fails, an error card replaces only
 * these parts.
 */
export async function DashboardData({ userId, prefs, view, now }: { userId: string; prefs: Prefs; view: DashboardView; now: number }) {
  const filters = dashboardFilters(view, prefs);

  let loaded;
  try {
    const rankedBySpf = view.sort !== "spf";
    const [ran, stats, apiState] = await Promise.all([
      runOptimizerMany(
        userId,
        filters,
        {
          crafting: { activity: "crafting" },
          refining: { activity: "refining" },
          // Same runs ranked by silver per Focus, so "best" never depends on how the lists are sorted.
          ...(rankedBySpf ? { bestCrafting: { activity: "crafting", sort: "spf" }, bestRefining: { activity: "refining", sort: "spf" } } : {}),
        } as Record<"crafting" | "refining" | "bestCrafting" | "bestRefining", Partial<typeof filters>>,
        prefs,
        now,
      ),
      getCacheStats(prefs.server),
      getApiState(prefs.server),
    ]);
    loaded = { ran, stats, apiState, rankedBySpf };
  } catch (error) {
    logError("dashboard.rankings", error);
    return <DashboardDataError />;
  }

  const { ran, stats, apiState, rankedBySpf } = loaded;
  const { crafting, refining, bestCrafting, bestRefining } = ran.results;
  const summary = summarize(crafting, refining, LIST_SIZE, rankedBySpf ? { crafting: bestCrafting, refining: bestRefining } : undefined);
  const shown = [...summary.crafting, ...summary.refining];
  const shownStale = shown.filter((o) => freshnessOf(o.oldestObservedAt, now).state === "stale").length;
  const noSpecs = Object.keys(ran.loaded.data.craftingLevels).length + Object.keys(ran.loaded.data.refiningLevels).length === 0;
  const ctx = { prefs, view, cachedRows: stats.rows };
  const searching = Boolean(view.query) || view.tier !== null;

  return (
    <div className="space-y-4">
      {noSpecs && (
        <div role="note" className="flex gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-muted-foreground">
            You have not saved any specialization levels, so Focus costs use the full base values and rankings will look worse than your real
            ones. {link("/specializations", "Update your specializations")}.
          </p>
        </div>
      )}

      <FocusOverview
        server={prefs.server}
        filters={filters}
        availableFocus={prefs.focusPoints}
        bestOverall={summary.bestOverall}
        bestCrafting={summary.bestCrafting}
        bestRefining={summary.bestRefining}
      />

      {searching && (
        <p className="text-sm text-muted-foreground" role="status">
          Showing {view.query ? <>results for “{view.query}”</> : "all items"}
          {view.tier !== null ? ` in tier ${view.tier}` : ""}: {summary.totalMatches.toLocaleString("en-US")} match
          {summary.totalMatches === 1 ? "" : "es"}.
        </p>
      )}

      <div className="grid gap-3 xl:grid-cols-2">
        <OpportunityList
          title="Top crafting opportunities"
          description="Highest ranked items to craft with your Focus."
          rows={summary.crafting}
          total={crafting.totalMatches}
          filters={filters}
          now={now}
          seeAllHref={`/focus-optimizer?${optimizerQuery({ ...filters, activity: "crafting" })}`}
          empty={emptyReason(crafting, { ...ctx, activity: "crafting" })}
        />
        <OpportunityList
          title="Top refining opportunities"
          description="Highest ranked resources to refine with your Focus."
          rows={summary.refining}
          total={refining.totalMatches}
          filters={filters}
          now={now}
          seeAllHref={`/focus-optimizer?${optimizerQuery({ ...filters, activity: "refining" })}`}
          empty={emptyReason(refining, { ...ctx, activity: "refining" })}
        />
      </div>

      <MarketInfoCard
        server={prefs.server}
        stats={stats}
        apiState={apiState}
        summary={summary}
        filters={filters}
        view={view}
        shownStale={shownStale}
        now={now}
      />
      <p className="text-xs text-muted-foreground">
        All figures are estimates from cached prices and average resource returns, priced at Normal quality. Open any row to see the full
        calculation. {link(`/dashboard?${dashboardQuery(view)}`, "Refresh this view")}.
      </p>
    </div>
  );
}
