import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { ApiStatus } from "@/components/market/api-status";
import { FetchOptimizerPricesForm } from "@/components/optimizer/fetch-prices-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MarketApiState } from "@/db/schema";
import { dashboardQuery, type DashboardView } from "@/lib/dashboard/filters";
import type { DashboardSummary } from "@/lib/dashboard/summary";
import { formatSilver } from "@/lib/format";
import { formatAge, freshnessOf } from "@/lib/market/freshness";
import type { OptimizerFilters } from "@/lib/optimizer/types";
import type { CacheStats } from "@/server/queries/market";

function Timestamp({ label, at, now, note }: { label: string; at: Date | null; now: number; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm" title={at ? `${at.toISOString().replace("T", " ").slice(0, 16)} UTC` : undefined}>
        {at ? (
          <>
            <time dateTime={at.toISOString()}>{formatAge(Math.max(0, now - at.getTime()))}</time>
            {note && <span className="block text-xs text-muted-foreground">{note}</span>}
          </>
        ) : (
          <span className="text-muted-foreground">Never</span>
        )}
      </dd>
    </div>
  );
}

function Warning({ tone, children }: { tone: "warn" | "ok"; children: React.ReactNode }) {
  const Icon = tone === "ok" ? CheckCircle2 : AlertTriangle;
  return (
    <div role="status" className="flex gap-3 rounded-lg border border-border p-3 text-sm">
      <Icon className={tone === "ok" ? "mt-0.5 size-4 shrink-0 text-success" : "mt-0.5 size-4 shrink-0 text-destructive"} aria-hidden="true" />
      <div className="min-w-0 space-y-2">{children}</div>
    </div>
  );
}

export function MarketInfoCard({
  server,
  stats,
  apiState,
  summary,
  filters,
  view,
  shownStale,
  now,
}: {
  server: string;
  stats: CacheStats;
  apiState: MarketApiState | null;
  summary: DashboardSummary;
  filters: OptimizerFilters;
  view: DashboardView;
  /** Listed opportunities that rely on a price older than the stale limit. */
  shownStale: number;
  now: number;
}) {
  const { excluded } = summary;
  const emptyCache = stats.rows === 0;
  const newest = freshnessOf(stats.newestObservedAt, now);
  const apiProblem =
    Boolean(apiState?.blockedUntil && apiState.blockedUntil.getTime() > now) || ((apiState?.consecutiveFailures ?? 0) > 0 && Boolean(apiState?.lastError));
  const noWarnings = !apiProblem && !emptyCache && summary.missingItems === 0 && excluded.stalePrices === 0 && shownStale === 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Market information</CardTitle>
        <CardDescription>
          Cached prices for the {server} server from the Albion Online Data Project. They are player reports, not real-time.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <dl className="divide-y divide-border">
          <Timestamp label="Last contact with the market service" at={apiState?.lastSuccessAt ?? null} now={now} />
          <Timestamp label="Prices last retrieved" at={stats.lastFetchedAt} now={now} note={`${formatSilver(stats.rows)} cached price rows`} />
          <Timestamp
            label="Newest order seen in game"
            at={stats.newestObservedAt}
            now={now}
            note={newest.state === "stale" ? "Stale" : undefined}
          />
        </dl>

        {apiProblem && <ApiStatus state={apiState} now={now} />}

        <div className="space-y-3">
          {emptyCache && (
            <Warning tone="warn">
              <p>
                <strong className="font-medium">No prices cached for this server yet.</strong> Rankings need prices. Retrieve them from the
                Market Prices page, or use the button below.
              </p>
            </Warning>
          )}

          {summary.missingItems > 0 && (
            <Warning tone="warn">
              <p>
                <strong className="font-medium">Missing prices.</strong> {formatSilver(summary.missingItems)} items have no usable price in your
                cities, so {formatSilver(excluded.missingPrices)} combinations cannot be ranked. Nothing is estimated for them.
              </p>
              <FetchOptimizerPricesForm filters={filters} />
            </Warning>
          )}

          {excluded.stalePrices > 0 && (
            <Warning tone="warn">
              <p>
                <strong className="font-medium">Stale prices.</strong> {formatSilver(excluded.stalePrices)} combinations were left out because a price
                is older than {view.ageHours === null ? "the limit" : `${view.ageHours} hours`}.{" "}
                <Link href={`/dashboard?${dashboardQuery(view, { age: "any" })}`} className="underline underline-offset-4 hover:text-foreground">
                  Include older prices
                </Link>
                .
              </p>
            </Warning>
          )}

          {shownStale > 0 && (
            <Warning tone="warn">
              <p>
                <strong className="font-medium">{formatSilver(shownStale)} listed opportunit{shownStale === 1 ? "y relies" : "ies rely"} on a price older than 24 hours.</strong>{" "}
                They are marked Stale in the lists.
              </p>
            </Warning>
          )}

          {noWarnings && (
            <Warning tone="ok">
              <p className="flex items-center gap-1.5">
                <Clock className="size-3.5 text-muted-foreground" aria-hidden="true" />
                No missing or stale price warnings for your current view.
              </p>
            </Warning>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
