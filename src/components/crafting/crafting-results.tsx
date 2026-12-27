import { CalculatorResults } from "@/components/calculators/calculator-results";
import { ALBION_SERVERS } from "@/config/albion";
import type { CraftingResult } from "@/lib/crafting/calculate";
import type { CraftingParams } from "@/lib/crafting/types";
import { findOption } from "@/lib/crafting/options";
import type { PricingMode } from "@/lib/market/pricing";

export function CraftingResults({
  result,
  params,
  itemName,
  productId,
  mode,
  now,
  refreshForm,
  salesTaxPercent,
  setupFeePercent,
  restored,
}: {
  result: CraftingResult;
  params: CraftingParams;
  itemName: string;
  productId: string;
  mode: PricingMode;
  now: number;
  /** The "Get latest prices" form, rendered by the page. */
  refreshForm: React.ReactNode;
  /** Tax and fee actually used: the account's, or the ones set under Advanced Settings. */
  salesTaxPercent: number;
  setupFeePercent: number;
  restored?: boolean;
}) {
  const group = findOption(params.item)?.group;
  const consumable = group === "food" || group === "potions";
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
        title: `${itemName} T${params.tier}.${params.enchant}`,
        subtitle: `Crafting in ${params.craftCity}, selling in ${params.sellCity} on ${serverLabel}.${result.itemsPerCraft > 1 ? ` Each craft makes ${result.itemsPerCraft} items.` : ""}`,
      }}
      noun={{ one: "craft", many: "crafts", perLabel: "Per craft" }}
      server={params.server}
      materialCity={params.craftCity}
      sellCity={params.sellCity}
      productQuality={params.quality}
      materialBasis={params.materialBasis}
      saleMethod={params.saleMethod}
      stationFee={params.stationFee}
      availableFocus={params.availableFocus}
      salesTaxPercent={salesTaxPercent}
      setupFeePercent={setupFeePercent}
      focusRequested={params.focus}
      cityLabel={`City bonus (${params.craftCity})`}
      noCityBonusNote={`${params.craftCity} has no crafting bonus for this item.`}
      stationNote={
        consumable
          ? "The game data does not state the station fee formula for food and potions. The equipment formula is used here, so treat this fee as an estimate."
          : group === "mounts"
            ? "The game data does not state the station fee formula for mounts. The equipment formula is used here, so treat this fee as an estimate."
            : undefined
      }
      returnsNote="When you craft, the game gives back part of the materials. Only returnable materials count."
    />
  );
}
