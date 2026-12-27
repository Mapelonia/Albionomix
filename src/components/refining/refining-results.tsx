import { CalculatorResults } from "@/components/calculators/calculator-results";
import { ALBION_SERVERS } from "@/config/albion";
import { describeItem } from "@/lib/albion/items";
import type { RefiningLine } from "@/lib/albion/refining";
import type { CraftingResult, MaterialRow } from "@/lib/crafting/calculate";
import type { PricingMode } from "@/lib/market/pricing";
import type { RefiningParams } from "@/lib/refining/types";

const sumGross = (rows: MaterialRow[], tag: string) => rows.filter((m) => m.tag === tag).reduce((s, m) => s + (m.grossCost ?? 0), 0);

export function RefiningResults({
  result,
  params,
  line,
  productId,
  mode,
  now,
  refreshForm,
  salesTaxPercent,
  setupFeePercent,
  restored,
}: {
  result: CraftingResult;
  params: RefiningParams;
  line: RefiningLine;
  productId: string;
  mode: PricingMode;
  now: number;
  refreshForm: React.ReactNode;
  /** Tax and fee actually used: the account's, or the ones set under Advanced Settings. */
  salesTaxPercent: number;
  setupFeePercent: number;
  restored?: boolean;
}) {
  const productName = describeItem(`T${params.tier}_${line.refined}`).name;
  const serverLabel = ALBION_SERVERS.find((s) => s.value === params.server)?.label ?? params.server;
  return (
    <CalculatorResults
      result={result}
      mode={mode}
      now={now}
      refreshForm={refreshForm}
      restored={restored}
      head={{
        iconId: productId,
        title: `${productName} T${params.tier}.${params.enchant}`,
        subtitle: `Refining ${line.label.toLowerCase()} in ${params.refineCity}, selling in ${params.sellCity} on ${serverLabel}.`,
      }}
      noun={{ one: "unit", many: "units", perLabel: "Per unit" }}
      server={params.server}
      materialCity={params.refineCity}
      sellCity={params.sellCity}
      productQuality={1}
      materialBasis={params.materialBasis}
      saleMethod={params.saleMethod}
      stationFee={params.stationFee}
      availableFocus={params.availableFocus}
      salesTaxPercent={salesTaxPercent}
      setupFeePercent={setupFeePercent}
      focusRequested={params.focus}
      cityLabel={`City bonus (${params.refineCity})`}
      noCityBonusNote={`${params.refineCity} has no refining bonus for ${line.label.toLowerCase()}.`}
      focusExplanation={`Each ${line.label.toLowerCase()} refining node adds 30 efficiency per level to every tier from 4 to 8, and 250 per level to its own tier.`}
      stationNote="Refined resources pay it per unit made."
      costSplit={{ raw: sumGross(result.materials, "raw"), additional: sumGross(result.materials, "add") }}
      returnsNote="Refining returns every material in the recipe, including the lower-tier refined resource."
    />
  );
}
