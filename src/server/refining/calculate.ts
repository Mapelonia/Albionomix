import "server-only";
import {
  BASE_REFINING_BONUS,
  getRefiningLine,
  getRefiningRecipe,
  itemValueOf,
  marketIdOf,
  refinedProductId,
  refiningCityBonus,
  refiningFocusNodes,
} from "@/lib/albion/refining";
import { calculateCrafting, type CraftingIngredient, type CraftingResult } from "@/lib/crafting/calculate";
import { cellKey, type PricingMode, type ResolvedPrice } from "@/lib/market/pricing";
import type { RefiningParams } from "@/lib/refining/types";
import { getEffectivePrices } from "@/server/market/effective-prices";
import { getSpecializationLevels } from "@/server/queries/specializations";

export type RefiningRun = {
  result: CraftingResult;
  productId: string;
  /** The product price as the calculation used it, for the manual price editor. */
  productPrice: ResolvedPrice | null;
  mode: PricingMode;
};

export function refiningItemIds(p: Pick<RefiningParams, "line" | "tier" | "enchant">) {
  const line = getRefiningLine(p.line);
  const recipe = line ? getRefiningRecipe(line, p.tier) : undefined;
  const ingredients = recipe?.ing[String(p.enchant)];
  if (!line || !recipe || !ingredients) return null;
  return {
    line,
    recipe,
    ingredients,
    productId: refinedProductId(line, p.tier, p.enchant),
    materialIds: ingredients.map((i) => marketIdOf(i.i)),
  };
}

/**
 * Runs the refining calculation for one user. Prices are read on every call from the user's price
 * source, manual prices and the cached market prices of the chosen server, so a changed price,
 * price source or market update shows up on the next request.
 */
export async function runRefiningCalculation(
  userId: string,
  p: RefiningParams,
  prefs: { pricingMode: PricingMode; salesTaxPercent: number; setupFeePercent: number },
): Promise<RefiningRun | null> {
  const ids = refiningItemIds(p);
  if (!ids) return null;

  // Materials are priced in the refining city and the product in the selling city. Resources
  // have no quality levels, so everything is Normal quality.
  const [levels, materialCells, productCells] = await Promise.all([
    getSpecializationLevels(userId, "refining"),
    getEffectivePrices(userId, p.server, ids.materialIds, { city: p.refineCity, quality: 1, mode: prefs.pricingMode }),
    getEffectivePrices(userId, p.server, [ids.productId], { city: p.sellCity, quality: 1, mode: prefs.pricingMode }),
  ]);

  const materialPrices: Record<string, ResolvedPrice | null> = {};
  for (const id of ids.materialIds) materialPrices[id] = materialCells.get(cellKey(id, p.refineCity, 1))?.[p.materialBasis] ?? null;
  const productPrice = productCells.get(cellKey(ids.productId, p.sellCity, 1))?.[p.saleMethod === "order" ? "sell" : "buy"] ?? null;

  // Refining recipes never contain artifacts or tokens: the game returns every ingredient.
  const ingredients: CraftingIngredient[] = ids.ingredients.map((ing) => ({
    id: marketIdOf(ing.i),
    n: ing.n,
    returnable: true,
    itemValue: itemValueOf(ing.i),
    tag: ing.t,
  }));

  const result = calculateCrafting({
    ingredients,
    outputPerCraft: 1,
    baseFocus: ids.recipe.f[p.enchant] ?? null,
    focusNodes: refiningFocusNodes(ids.line),
    tier: p.tier,
    baseBonus: BASE_REFINING_BONUS,
    cityBonus: refiningCityBonus(p.refineCity, ids.line.key),
    crafts: p.quantity,
    stationFeeRate: p.stationFee,
    useFocus: p.focus,
    availableFocus: p.availableFocus,
    customBonus: p.customBonus,
    saleMethod: p.saleMethod,
    salesTaxPercent: prefs.salesTaxPercent,
    setupFeePercent: prefs.setupFeePercent,
    levels,
    materialPrices,
    productPrice,
    productId: ids.productId,
  });

  return { result, productId: ids.productId, productPrice, mode: prefs.pricingMode };
}
