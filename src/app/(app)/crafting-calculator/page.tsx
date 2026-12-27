import type { Metadata } from "next";
import { ManualPricesPanel, type ManualPriceRowData } from "@/components/calculators/manual-prices-panel";
import { CraftingForm } from "@/components/crafting/crafting-form";
import { CraftingResults } from "@/components/crafting/crafting-results";
import { RefreshCraftingPricesForm } from "@/components/crafting/refresh-prices-form";
import { InlineMessage } from "@/components/shared/inline-message";
import { PageHeader } from "@/components/shared/page-header";
import { familyName, getFamily } from "@/lib/albion/items";
import { craftingCities } from "@/lib/albion/recipes";
import { requireUser } from "@/lib/auth/session";
import { first } from "@/lib/calculators/common";
import { craftingItemOptions, parseCraftingParams } from "@/lib/crafting/options";
import { requestTime } from "@/lib/market/freshness";
import { logError } from "@/lib/log";
import { runCraftingCalculation } from "@/server/crafting/calculate";
import { getCalculatorSelection } from "@/server/queries/calculator-selections";
import { getPreferences } from "@/server/queries/preferences";

export const metadata: Metadata = { title: "Crafting Calculator" };

/** The calculator can ask the market service for prices, which takes a few seconds. */
export const maxDuration = 30;

export default async function CraftingCalculatorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const prefs = await getPreferences(user.id);
  const address = await searchParams;

  // Without an item in the address, open on what the player calculated last time.
  let saved: Record<string, string> | null = null;
  if (!first(address, "item")) {
    saved = await getCalculatorSelection(user.id, "crafting").catch((error) => {
      logError("calculator.restore", error);
      return null;
    });
  }
  const { params, submitted, error } = parseCraftingParams(saved ? { ...saved, ...address } : address, {
    server: prefs.server,
    craftCity: prefs.craftingCity,
    stationFee: prefs.craftingStationFee,
    availableFocus: prefs.focusPoints,
  });
  const restored = Boolean(saved) && submitted && !error;

  // The calculation uses the account's tax, fee and price source unless Advanced Settings changed them.
  const effective = {
    pricingMode: params.pricingMode ?? prefs.pricingMode,
    salesTaxPercent: params.salesTax ?? prefs.salesTaxPercent,
    setupFeePercent: params.setupFee ?? prefs.setupFeePercent,
  };
  const options = craftingItemOptions();
  const run = submitted && !error && params.item ? await runCraftingCalculation(user.id, params, effective) : null;
  const family = params.item ? getFamily(params.item) : undefined;
  const itemName = family ? familyName(family, params.tier) : params.item;
  const now = requestTime();

  const manualRows: ManualPriceRowData[] | null = run
    ? [
        ...run.result.materials.map((m) => ({
          itemId: m.id,
          role: "Material" as const,
          city: params.craftCity,
          quality: 1,
          priceType: params.materialBasis,
          price: m.price,
        })),
        {
          itemId: run.productId,
          role: "Product" as const,
          city: params.sellCity,
          quality: params.quality,
          priceType: params.saleMethod === "order" ? ("sell" as const) : ("buy" as const),
          price: run.productPrice,
        },
      ]
    : null;

  return (
    <>
      <PageHeader
        title="Crafting Calculator"
        description="Estimate the profit and Focus efficiency of crafting equipment, food, potions and mounts. Recipes, Focus values and bonuses come from the Albion Online game data."
      />
      <CraftingForm
        key={JSON.stringify(params)}
        options={options}
        initial={params}
        craftingCities={craftingCities}
        account={{ salesTaxPercent: prefs.salesTaxPercent, setupFeePercent: prefs.setupFeePercent, pricingMode: prefs.pricingMode }}
        manualPrices={<ManualPricesPanel server={params.server} rows={manualRows} now={now} />}
      />
      {error && (
        <InlineMessage tone="error" title="Check your entries">
          {error}
        </InlineMessage>
      )}
      {submitted && !error && !run && (
        <InlineMessage tone="warning" title="No recipe found">
          The game data has no recipe for {itemName} at tier {params.tier}.{params.enchant}. Try another tier or enchantment.
        </InlineMessage>
      )}
      {run ? (
        <CraftingResults
          result={run.result}
          params={params}
          itemName={itemName}
          productId={run.productId}
          mode={run.mode}
          now={now}
          salesTaxPercent={effective.salesTaxPercent}
          setupFeePercent={effective.setupFeePercent}
          restored={restored}
          refreshForm={<RefreshCraftingPricesForm params={params} />}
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
          <RefreshCraftingPricesForm params={params} />
        </div>
      )}
    </>
  );
}
