import "server-only";
import { buildItemId } from "@/lib/albion/items";
import {
  BASE_PRODUCTION_BONUS,
  cityCraftingBonus,
  getRecipeFamily,
  getTierRecipe,
  ingredientValue,
  marketIngredientId,
  recipeIngredients,
  stationFeeKnown,
} from "@/lib/albion/recipes";
import { calculateCrafting, type CraftingIngredient, type CraftingResult } from "@/lib/crafting/calculate";
import type { CraftingParams } from "@/lib/crafting/options";
import { cellKey, type PricingMode, type ResolvedPrice } from "@/lib/market/pricing";
import { getEffectivePrices } from "@/server/market/effective-prices";
import { getSpecializationLevels } from "@/server/queries/specializations";

export type CraftingRun = {
  result: CraftingResult;
  productId: string;
  /** The product price as the calculation used it, for the manual price editor. */
  productPrice: ResolvedPrice | null;
  mode: PricingMode;
  /** Ids to request from the market service so every price can be filled in. */
  materialIds: string[];
};

export function craftingItemIds(p: Pick<CraftingParams, "item" | "tier" | "enchant">) {
  const recipe = getTierRecipe(p.item, p.tier);
  if (!recipe) return null;
  return {
    productId: buildItemId({ b: p.item }, p.tier, p.enchant),
    materialIds: recipeIngredients(recipe, p.enchant).map((ing) => marketIngredientId(ing, p.enchant)),
  };
}

/**
 * Runs the calculation for one user. Prices are looked up on every call from the user's price
 * source, manual prices and the cached market prices of the chosen server, so a changed price,
 * price source or market update shows up on the next request.
 */
export async function runCraftingCalculation(
  userId: string,
  p: CraftingParams,
  prefs: { pricingMode: PricingMode; salesTaxPercent: number; setupFeePercent: number },
): Promise<CraftingRun | null> {
  const family = getRecipeFamily(p.item);
  const recipe = getTierRecipe(p.item, p.tier);
  const ids = craftingItemIds(p);
  if (!family || !recipe || !ids) return null;

  const [levels, materialCells, productCells] = await Promise.all([
    getSpecializationLevels(userId, "crafting"),
    getEffectivePrices(userId, p.server, ids.materialIds, { city: p.craftCity, quality: 1, mode: prefs.pricingMode }),
    getEffectivePrices(userId, p.server, [ids.productId], { city: p.sellCity, quality: p.quality, mode: prefs.pricingMode }),
  ]);

  const materialPrices: Record<string, ResolvedPrice | null> = {};
  for (const id of ids.materialIds) {
    materialPrices[id] = materialCells.get(cellKey(id, p.craftCity, 1))?.[p.materialBasis] ?? null;
  }
  const productPrice = productCells.get(cellKey(ids.productId, p.sellCity, p.quality))?.[p.saleMethod === "order" ? "sell" : "buy"] ?? null;

  const feeKnown = stationFeeKnown(recipe, p.enchant);
  const ingredients: CraftingIngredient[] = recipeIngredients(recipe, p.enchant).map((ing) => ({
    id: marketIngredientId(ing, p.enchant),
    n: ing.n,
    returnable: ing.r === 1,
    // An ingredient with no item value in the game data makes the station fee unknown.
    itemValue: !feeKnown ? null : (ingredientValue(ing, p.enchant) ?? null),
  }));

  const result = calculateCrafting({
    ingredients,
    outputPerCraft: recipe.out ?? 1,
    baseFocus: recipe.f[p.enchant] ?? null,
    focusNodes: family.fx,
    tier: p.tier,
    baseBonus: BASE_PRODUCTION_BONUS,
    cityBonus: cityCraftingBonus(p.craftCity, family.cc),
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

  return { result, productId: ids.productId, productPrice, mode: prefs.pricingMode, materialIds: ids.materialIds };
}
