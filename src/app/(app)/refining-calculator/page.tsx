import type { Metadata } from "next";
import { ManualPricesPanel, type ManualPriceRowData } from "@/components/calculators/manual-prices-panel";
import { RefiningForm } from "@/components/refining/refining-form";
import { RefiningResults } from "@/components/refining/refining-results";
import { RefreshRefiningPricesForm } from "@/components/refining/refresh-prices-form";
import { InlineMessage } from "@/components/shared/inline-message";
import { PageHeader } from "@/components/shared/page-header";
import { getRefiningLine, refiningCities } from "@/lib/albion/refining";
import { requireUser } from "@/lib/auth/session";
import { first } from "@/lib/calculators/common";
import { logError } from "@/lib/log";
import { requestTime } from "@/lib/market/freshness";
import { parseRefiningParams, refiningOptions } from "@/lib/refining/options";
import { runRefiningCalculation } from "@/server/refining/calculate";
import { getCalculatorSelection } from "@/server/queries/calculator-selections";
import { getPreferences } from "@/server/queries/preferences";

export const metadata: Metadata = { title: "Refining Calculator" };

/** The calculator can ask the market service for prices, which takes a few seconds. */
export const maxDuration = 30;

export default async function RefiningCalculatorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const prefs = await getPreferences(user.id);
  const address = await searchParams;

  // Without a resource in the address, open on what the player calculated last time.
  let saved: Record<string, string> | null = null;
  if (!first(address, "line")) {
    saved = await getCalculatorSelection(user.id, "refining").catch((error) => {
      logError("calculator.restore", error);
      return null;
    });
  }
  const { params, submitted, error } = parseRefiningParams(saved ? { ...saved, ...address } : address, {
    server: prefs.server,
    refineCity: prefs.refiningCity,
    stationFee: prefs.refiningStationFee,
    availableFocus: prefs.focusPoints,
  });
  const restored = Boolean(saved) && submitted && !error;

  // The calculation uses the account's tax, fee and price source unless Advanced Settings changed them.
  const effective = {
    pricingMode: params.pricingMode ?? prefs.pricingMode,
    salesTaxPercent: params.salesTax ?? prefs.salesTaxPercent,
    setupFeePercent: params.setupFee ?? prefs.setupFeePercent,
  };
  const options = refiningOptions();
  const line = params.line ? getRefiningLine(params.line) : undefined;
  const run = submitted && !error && line ? await runRefiningCalculation(user.id, params, effective) : null;
  const now = requestTime();

  const manualRows: ManualPriceRowData[] | null = run
    ? [
        ...run.result.materials.map((m) => ({
          itemId: m.id,
          role: "Material" as const,
          city: params.refineCity,
          quality: 1,
          priceType: params.materialBasis,
          price: m.price,
        })),
        {
          itemId: run.productId,
          role: "Product" as const,
          city: params.sellCity,
          quality: 1,
          priceType: params.saleMethod === "order" ? ("sell" as const) : ("buy" as const),
          price: run.productPrice,
        },
      ]
    : null;

  return (
    <>
      <PageHeader
        title="Refining Calculator"
        description="Estimate the profit and Focus efficiency of refining raw resources. Recipes, Focus values and bonuses come from the Albion Online game data."
      />
      <RefiningForm
        key={JSON.stringify(params)}
        options={options}
        initial={params}
        cities={refiningCities}
        account={{ salesTaxPercent: prefs.salesTaxPercent, setupFeePercent: prefs.setupFeePercent, pricingMode: prefs.pricingMode }}
        manualPrices={<ManualPricesPanel server={params.server} rows={manualRows} now={now} />}
      />
      {error && (
        <InlineMessage tone="error" title="Check your entries">
          {error}
        </InlineMessage>
      )}
      {submitted && !error && line && !run && (
        <InlineMessage tone="warning" title="No recipe found">
          The game data has no refining recipe for {line.label.toLowerCase()} at tier {params.tier}.{params.enchant}. Try another tier or enchantment.
        </InlineMessage>
      )}
      {run && line ? (
        <RefiningResults
          result={run.result}
          params={params}
          line={line}
          productId={run.productId}
          mode={run.mode}
          now={now}
          salesTaxPercent={effective.salesTaxPercent}
          setupFeePercent={effective.setupFeePercent}
          restored={restored}
          refreshForm={<RefreshRefiningPricesForm params={params} />}
        />
      ) : (
        !error &&
        !submitted && (
          <p className="text-sm text-muted-foreground">
            Your results appear here. Prices come from the Market Prices page cache and your own manual prices, following your price
            source setting.
          </p>
        )
      )}
      {run && run.result.missingPrices.length === 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Prices out of date? Retrieve the latest market prices for this recipe.</p>
          <RefreshRefiningPricesForm params={params} />
        </div>
      )}
    </>
  );
}
