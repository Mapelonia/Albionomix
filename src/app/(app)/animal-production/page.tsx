import type { Metadata } from "next";
import { AnimalForm } from "@/components/animals/animal-form";
import { AnimalResults } from "@/components/animals/animal-results";
import { RefreshAnimalPricesForm } from "@/components/animals/refresh-prices-form";
import { ManualPricesPanel, type ManualPriceRowData } from "@/components/calculators/manual-prices-panel";
import { InlineMessage } from "@/components/shared/inline-message";
import { PageHeader } from "@/components/shared/page-header";
import { describeItem } from "@/lib/albion/items";
import { animalFormOptions, parseAnimalParams } from "@/lib/animals/options";
import { getAnimal, getMeatRecipe } from "@/lib/animals/data";
import { requireUser } from "@/lib/auth/session";
import { first } from "@/lib/calculators/common";
import { logError } from "@/lib/log";
import { requestTime } from "@/lib/market/freshness";
import { runAnimalCalculation } from "@/server/animals/calculate";
import { getCalculatorSelection } from "@/server/queries/calculator-selections";
import { getPreferences } from "@/server/queries/preferences";
export const metadata: Metadata = { title: "Animal Production" };
/** The calculator can ask the market service for prices, which takes a few seconds. */
export const maxDuration = 30;
export default async function AnimalProductionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const prefs = await getPreferences(user.id);
  const address = await searchParams;
  // Without an animal in the address, open on what the player calculated last time.
  let saved: Record<string, string> | null = null;
  if (!first(address, "animal")) {
    saved = await getCalculatorSelection(user.id, "animals").catch((error) => {
      logError("calculator.restore", error);
      return null;
    });
  }
  const { params, submitted, error } = parseAnimalParams(saved ? { ...saved, ...address } : address, {
    server: prefs.server,
    location: prefs.craftingCity,
    stationFee: prefs.craftingStationFee,
    availableFocus: prefs.focusPoints,
  });
  const restored = Boolean(saved) && submitted && !error;
  const effective = {
    pricingMode: params.pricingMode ?? prefs.pricingMode,
    salesTaxPercent: params.salesTax ?? prefs.salesTaxPercent,
    setupFeePercent: params.setupFee ?? prefs.setupFeePercent,
  };
  const run = submitted && !error && params.line ? await runAnimalCalculation(user.id, params, effective) : null;
  const now = requestTime();
  const manualRows: ManualPriceRowData[] | null = run
    ? run.rows.map((r) => ({ itemId: r.itemId, role: r.role, city: r.role === "Material" ? params.location : params.sellCity, quality: 1, priceType: r.priceType, price: r.price }))
    : null;
  const animal = params.line ? getAnimal(params.line, params.tier) : undefined;
  const meat = params.activity === "butchering" && params.line ? getMeatRecipe(params.line) : undefined;
  const iconId = meat ? meat.id : (animal?.grown ?? "");
  const title = run
    ? run.activity === "butchering"
      ? `${describeItem(run.meatId).name} from ${describeItem(run.animalId).name}`
      : run.activity === "products"
        ? `${describeItem(run.result.productId).name} from ${describeItem(animal?.grown ?? "").name}`
        : describeItem(animal?.grown ?? "").name
    : "";
  return (
    <>
      <PageHeader
        title="Animal Production"
        description="Estimate the profit of raising mounts and livestock, collecting animal products and butchering. Growth times, feed and yields come from the Albion Online game data."
      />
      <AnimalForm
        key={JSON.stringify(params)}
        options={animalFormOptions()}
        initial={params}
        account={{ salesTaxPercent: prefs.salesTaxPercent, setupFeePercent: prefs.setupFeePercent, pricingMode: prefs.pricingMode }}
        manualPrices={<ManualPricesPanel server={params.server} rows={manualRows} now={now} />}
      />
      {error && (
        <InlineMessage tone="error" title="Check your entries">
          {error}
        </InlineMessage>
      )}
      {submitted && !error && !run && (
        <InlineMessage tone="warning" title="Nothing to calculate">
          The game data has no data for that animal and activity. Try another tier.
        </InlineMessage>
      )}
      {run && (
        <AnimalResults run={run} params={params} title={title} iconId={iconId} restored={restored} refreshForm={<RefreshAnimalPricesForm params={params} />} />
      )}
      {run && run.result.missing.length === 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Prices out of date? Retrieve the latest market prices for this calculation.</p>
          <RefreshAnimalPricesForm params={params} />
        </div>
      )}
      {!run && !error && !submitted && (
        <p className="text-sm text-muted-foreground">
          Your results appear here. Prices come from the Market Prices page cache and your own manual prices, following your price source setting. Kennel
          animals and animals that drop from creatures are not included, because the game data does not describe how to raise them.
        </p>
      )}
    </>
  );
}
