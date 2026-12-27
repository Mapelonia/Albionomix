import type { Metadata } from "next";
import { Info } from "lucide-react";
import { ApiStatus } from "@/components/market/api-status";
import { HistoryPanel } from "@/components/market/history-panel";
import { MarketFiltersForm } from "@/components/market/market-filters-form";
import { MarketTable } from "@/components/market/market-table";
import { ManualPricesCard, type EditTarget } from "@/components/market/price-overrides-card";
import { PricingModeForm } from "@/components/market/pricing-mode-form";
import { RefreshPricesForm } from "@/components/market/refresh-form";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MARKET_LIMITS, MARKET_LOCATIONS } from "@/config/market";
import { isValidItemId } from "@/lib/albion/items";
import { requireUser } from "@/lib/auth/session";
import { parseMarketFilters, selectItems } from "@/lib/market/filters";
import { formatAge, requestTime } from "@/lib/market/freshness";
import { buildPriceCells, OVERRIDE_GROUPS, type OverrideGroup } from "@/lib/market/pricing";
import { buildRows } from "@/lib/market/view";
import { getApiState, getCachedPrices, getHistory, getRecentPrices } from "@/server/queries/market";
import { getPreferences } from "@/server/queries/preferences";
import { listOverrides } from "@/server/queries/price-overrides";

export const metadata: Metadata = { title: "Market Prices" };

/** A refresh can make several API calls with a pause between them. */
export const maxDuration = 30;

const MAX_ROWS = 300;
const RECENT_LIMIT = 200;

type Params = Record<string, string | string[] | undefined>;
const one = (p: Params, k: string) => (typeof p[k] === "string" ? (p[k] as string) : null);

function parseEdit(p: Params): EditTarget | null {
  const itemId = one(p, "edit");
  const city = one(p, "ecity");
  const quality = Number(one(p, "eq"));
  if (!itemId || !isValidItemId(itemId)) return null;
  if (!(MARKET_LOCATIONS as readonly string[]).includes(city ?? "")) return null;
  if (!Number.isInteger(quality) || quality < 1 || quality > 5) return null;
  return { itemId, city: city!, quality };
}

export default async function MarketPricesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await requireUser();
  const params = await searchParams;
  const prefs = await getPreferences(user.id);
  const filters = parseMarketFilters(params, prefs.server);
  const mode = prefs.pricingMode;
  const now = requestTime();

  const selection = selectItems(filters);
  const searching = selection.itemIds.length > 0;

  // Everything below is for one server: market rows and manual prices are both filtered by it,
  // so prices from another server can never show up here.
  const [cached, apiState, overrides] = await Promise.all([
    searching
      ? getCachedPrices(filters.server, selection.itemIds, filters.city, filters.quality)
      : getRecentPrices(filters.server, filters, RECENT_LIMIT),
    getApiState(filters.server),
    listOverrides(user.id, filters.server),
  ]);

  // Table: market rows plus the user's prices for the same items and filters.
  const tableItemIds = searching ? new Set(selection.itemIds) : new Set(cached.map((r) => r.itemId));
  const tableOverrides = overrides.filter(
    (o) =>
      tableItemIds.has(o.itemId) &&
      (!filters.city || o.city === filters.city) &&
      (!filters.quality || o.quality === filters.quality),
  );
  const cells = buildPriceCells({ mode, autoRows: cached, overrides: tableOverrides });
  const allRows = buildRows(cells, cached, searching ? selection.itemIds : null, mode);
  const rows = allRows.slice(0, MAX_ROWS);
  const pricedCount = allRows.filter((r) => r.kind === "priced").length;
  const latestFetch = cached.reduce<Date | null>((m, r) => (!m || r.fetchedAt > m ? r.fetchedAt : m), null);

  // Manage list: every manual price on this server, with its cached market price.
  const overriddenIds = [...new Set(overrides.map((o) => o.itemId))];
  const manageAutoRows = overriddenIds.length ? await getCachedPrices(filters.server, overriddenIds, null, null) : [];
  const groupParam = one(params, "og");
  const group = OVERRIDE_GROUPS.find((g) => g.key === groupParam)?.key as OverrideGroup | undefined;

  // Optional history panel, opened from a table row.
  const historyItem = one(params, "history");
  const historyCity = one(params, "hcity");
  const historyQuality = Number(one(params, "hq"));
  const showHistory =
    historyItem !== null &&
    isValidItemId(historyItem) &&
    (MARKET_LOCATIONS as readonly string[]).includes(historyCity ?? "") &&
    Number.isInteger(historyQuality) &&
    historyQuality >= 1 &&
    historyQuality <= 5;
  const history = showHistory ? await getHistory(filters.server, historyItem, historyCity!, historyQuality) : null;

  return (
    <>
      <PageHeader
        title="Market Prices"
        description="Search item prices by server, city, tier, enchantment and quality, and set your own prices."
      />

      <div role="note" className="flex gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="text-muted-foreground">
          Market prices come from the{" "}
          <a className="underline underline-offset-4 hover:text-foreground" href="https://www.albion-online-data.com" target="_blank" rel="noreferrer">
            Albion Online Data Project
          </a>
          , where players upload the market orders they see in game. Albionomix caches them, so they are{" "}
          <strong className="font-medium text-foreground">not real-time</strong> and can be hours or days old. Each price shows
          when it was last observed. Where no order was seen, no price is shown. Sell price means the lowest sell order and buy
          price the highest buy order.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Price source</CardTitle>
          <CardDescription>
            Decides which price your calculations use. Changing it updates every price on this page and in the calculators
            straight away.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PricingModeForm mode={mode} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Find items</CardTitle>
          <CardDescription>Filters are saved in the page address, so you can bookmark a view.</CardDescription>
        </CardHeader>
        <CardContent>
          <MarketFiltersForm filters={filters} accountServer={prefs.server} />
        </CardContent>
      </Card>

      <ApiStatus state={apiState} now={now} />

      <Card>
        <CardHeader>
          <CardTitle>{searching ? "Prices" : "Recently retrieved prices"}</CardTitle>
          <CardDescription>
            {searching
              ? `${selection.itemIds.length} item${selection.itemIds.length === 1 ? "" : "s"} matched on ${filters.server}.`
              : `Search for an item to see its prices. Until then, the most recently retrieved prices on ${filters.server} are listed.`}
            {latestFetch ? ` Market cache last updated ${formatAge(now - latestFetch.getTime())}.` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {searching && <RefreshPricesForm filters={filters} />}

          {searching && selection.truncated && (
            <p className="text-xs text-muted-foreground">
              Your search matched more than can be handled at once ({selection.totalFamilies} item types). Showing and fetching
              the closest matches only. Add a tier or enchantment filter, or search a more specific name.
            </p>
          )}
          {searching && selection.itemIds.length > MARKET_LIMITS.maxFetchItems && (
            <p className="text-xs text-muted-foreground">
              Each refresh retrieves up to {MARKET_LIMITS.maxFetchItems} items to stay within the API limits.
            </p>
          )}

          {rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {searching
                ? "No items matched your search."
                : "Nothing has been retrieved for this server and filters yet. Search for an item, then choose Get latest prices."}
            </p>
          ) : (
            <MarketTable rows={rows} filters={filters} now={now} />
          )}

          {allRows.length > MAX_ROWS && (
            <p className="text-xs text-muted-foreground">
              Showing the first {MAX_ROWS} of {allRows.length} rows. Narrow the filters to see the rest.
            </p>
          )}
          {searching && rows.length > 0 && pricedCount === 0 && (
            <p className="text-xs text-muted-foreground">
              No prices have been observed for these filters. The service only knows orders that players have viewed in game.
            </p>
          )}
        </CardContent>
      </Card>

      {history && (
        <HistoryPanel
          server={filters.server}
          itemId={historyItem!}
          city={historyCity!}
          quality={historyQuality}
          points={history.points}
          fetchedAt={history.fetchedAt}
          now={now}
        />
      )}

      <ManualPricesCard
        filters={filters}
        mode={mode}
        overrides={overrides}
        autoRows={manageAutoRows}
        edit={parseEdit(params)}
        group={group ?? null}
        now={now}
      />
    </>
  );
}
