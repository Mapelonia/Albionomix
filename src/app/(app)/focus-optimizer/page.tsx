import type { Metadata } from "next";
import Link from "next/link";
import { Disclosure } from "@/components/calculators/disclosure";
import { FetchOptimizerPricesForm } from "@/components/optimizer/fetch-prices-form";
import { OptimizerFiltersForm } from "@/components/optimizer/filters-form";
import { OpportunityCards } from "@/components/optimizer/results-table";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import { formatSilver } from "@/lib/format";
import { requestTime } from "@/lib/market/freshness";
import { MODE_LABELS } from "@/lib/market/pricing";
import { parseOptimizerFilters } from "@/lib/optimizer/filters";
import { SORT_OPTIONS } from "@/lib/optimizer/types";
import { runOptimizer } from "@/server/optimizer/run";
import { getPreferences } from "@/server/queries/preferences";

export const metadata: Metadata = { title: "Focus Optimizer" };

/** A price fetch can make several API calls with a pause between them. */
export const maxDuration = 30;

export default async function FocusOptimizerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const prefs = await getPreferences(user.id);
  const filters = parseOptimizerFilters(await searchParams, { server: prefs.server, availableFocus: prefs.focusPoints });
  const now = requestTime();
  const result = await runOptimizer(user.id, filters, prefs, now);
  const { excluded } = result;
  const skippedForPrices = excluded.missingPrices + excluded.stalePrices;
  const sortLabel = SORT_OPTIONS.find((s) => s.key === filters.sort)?.label ?? "";

  const emptyText =
    skippedForPrices > 0
      ? "Most combinations are missing prices or have prices that are too old. Get the missing market prices below, or allow older prices."
      : excluded.focusTooLow + excluded.invalidFocus > 0 && result.considered === 0
        ? "Your available Focus does not cover a single craft of anything that matches. Raise it, or loosen the filters."
        : "Nothing matches these filters. Try another category, tier or city.";

  return (
    <>
      <PageHeader
        title="Focus Optimizer"
        description="Finds the crafts and refines where spending Focus earns the most, using your specializations, prices, cities, fees and taxes."
      />

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>Choosing only an item category narrows the list to crafting, and only a resource to refining. Filters are saved in the page address.</CardDescription>
        </CardHeader>
        <CardContent>
          <OptimizerFiltersForm filters={filters} accountServer={prefs.server} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Opportunities</CardTitle>
          <CardDescription>
            {result.totalMatches === 0
              ? "No opportunities match."
              : `${formatSilver(result.totalMatches)} found, ranked by ${sortLabel}${result.totalMatches > result.opportunities.length ? `. Showing the top ${result.opportunities.length}` : ""}.`}{" "}
            {formatSilver(result.considered)} combinations were checked on {filters.server}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {result.opportunities.length > 0 ? (
            <OpportunityCards rows={result.opportunities} filters={filters} now={now} />
          ) : (
            <EmptyState title="No opportunities to show" description={emptyText} />
          )}
          {result.opportunities.some((o) => o.checkPrices) && (
            <p className="text-xs text-muted-foreground">
              A warning mark means the revenue is more than four times the material cost. That is often a single odd market order, so check the prices before
              relying on it.
            </p>
          )}

          <Disclosure title="Left out" summary={`${formatSilver(excluded.missingPrices + excluded.stalePrices)} for prices`}>
            <ul className="grid gap-x-8 gap-y-1 text-sm text-muted-foreground sm:grid-cols-2">
              <li>Missing a required price: {formatSilver(excluded.missingPrices)}</li>
              <li>Prices older than the limit: {formatSilver(excluded.stalePrices)}</li>
              <li>Not enough Focus for one craft: {formatSilver(excluded.focusTooLow)}</li>
              <li>No valid Focus cost: {formatSilver(excluded.invalidFocus)}</li>
              <li>Recipe cannot be priced: {formatSilver(excluded.unsupported)}</li>
              <li>No gain from Focus: {formatSilver(excluded.noFocusGain)}</li>
              {filters.profitableOnly && <li>Not profitable: {formatSilver(excluded.notProfitable)}</li>}
            </ul>
          </Disclosure>

          {result.missing.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                {formatSilver(new Set(result.missing.map((m) => m.itemId)).size)} items need a price lookup. Each press retrieves up to 150 of them from the Albion
                Online Data Project; run it again to continue.
              </p>
              <FetchOptimizerPricesForm filters={filters} />
            </div>
          )}
        </CardContent>
      </Card>

      <Disclosure title="How this works" summary="Estimates from cached prices, not real-time">
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>
            Each opportunity spends your Focus budget on one recipe with the same calculation as the{" "}
            <Link href="/crafting-calculator" className="underline underline-offset-4 hover:text-foreground">
              crafting
            </Link>{" "}
            and{" "}
            <Link href="/refining-calculator" className="underline underline-offset-4 hover:text-foreground">
              refining
            </Link>{" "}
            calculators. Additional silver per Focus is the expected profit with Focus minus the expected profit without it, divided by the Focus used.
          </p>
          <p>
            All figures are estimates from cached market prices (not real-time), your price source ({MODE_LABELS[prefs.pricingMode].label}) and average resource
            returns. Crafted items are priced at Normal quality. An opportunity is only listed when every price it needs is known and recent enough; nothing is
            filled in.
          </p>
        </div>
      </Disclosure>
    </>
  );
}
