import "server-only";
import { BASE_PRODUCTION_BONUS } from "@/lib/albion/recipes";
import {
  calculateButchering,
  calculateProducts,
  calculateRaising,
  type ButcherResult,
  type Money,
  type ProductsResult,
  type RaiseResult,
} from "@/lib/animals/calculate";
import { butcherCityBonus, cityYieldBonus, getAnimal, getFeed, getMeatRecipe } from "@/lib/animals/data";
import type { AnimalParams } from "@/lib/animals/types";
import { cellKey, type PricingMode, type ResolvedPrice } from "@/lib/market/pricing";
import { getEffectivePrices } from "@/server/market/effective-prices";
import { getSpecializationLevels } from "@/server/queries/specializations";
export type PriceRow = { itemId: string; role: "Material" | "Product"; city: string; priceType: "sell" | "buy"; price: ResolvedPrice | null };
export type AnimalRun =
  | { activity: "raise"; result: RaiseResult; rows: PriceRow[]; ids: string[]; mode: PricingMode; offspringNote: boolean; yieldNote: null }
  | { activity: "products"; result: ProductsResult; rows: PriceRow[]; ids: string[]; mode: PricingMode; yieldBonus: number; cityYield: number }
  | { activity: "butchering"; result: ButcherResult; rows: PriceRow[]; ids: string[]; mode: PricingMode; cityBonus: number; meatId: string; animalId: string };
/** The item ids a calculation reads, grouped by the city they are priced in. Used for price refreshes too. */
export function animalItemIds(p: Pick<AnimalParams, "activity" | "line" | "tier" | "feed">): { buy: string[]; sell: string[] } | null {
  if (p.activity === "butchering") {
    const m = getMeatRecipe(p.line);
    return m ? { buy: [m.animal], sell: [m.id] } : null;
  }
  const a = getAnimal(p.line, p.tier);
  if (!a) return null;
  if (p.activity === "products") return a.produce ? { buy: [p.feed], sell: [a.produce.item] } : null;
  return { buy: [a.baby, p.feed], sell: [a.grown] };
}
export async function runAnimalCalculation(
  userId: string,
  p: AnimalParams,
  prefs: { pricingMode: PricingMode; salesTaxPercent: number; setupFeePercent: number },
): Promise<AnimalRun | null> {
  const ids = animalItemIds(p);
  if (!ids) return null;
  const sellType = p.saleMethod === "order" ? "sell" : "buy";
  const [buyCells, sellCells] = await Promise.all([
    getEffectivePrices(userId, p.server, ids.buy, { city: p.location, quality: 1, mode: prefs.pricingMode }),
    getEffectivePrices(userId, p.server, ids.sell, { city: p.sellCity, quality: 1, mode: prefs.pricingMode }),
  ]);
  const buy = (id: string): ResolvedPrice | null => buyCells.get(cellKey(id, p.location, 1))?.[p.materialBasis] ?? null;
  const out = (id: string): ResolvedPrice | null => sellCells.get(cellKey(id, p.sellCity, 1))?.[sellType] ?? null;
  const money = (r: ResolvedPrice | null): Money => r?.effective ?? null;
  const rows: PriceRow[] = [
    ...ids.buy.map((id) => ({ itemId: id, role: "Material" as const, city: p.location, priceType: p.materialBasis, price: buy(id) })),
    ...ids.sell.map((id) => ({ itemId: id, role: "Product" as const, city: p.sellCity, priceType: sellType as "sell" | "buy", price: out(id) })),
  ];
  const terms = { saleMethod: p.saleMethod, salesTaxPercent: prefs.salesTaxPercent, setupFeePercent: prefs.setupFeePercent };
  const allIds = [...ids.buy, ...ids.sell];
  if (p.activity === "butchering") {
    const meat = getMeatRecipe(p.line);
    if (!meat) return null;
    const levels = await getSpecializationLevels(userId, "crafting");
    const cityBonus = butcherCityBonus(p.location, p.line);
    const result = calculateButchering({
      ...terms,
      recipe: meat,
      animalId: meat.animal,
      meatId: meat.id,
      tier: meat.tier,
      quantity: p.quantity,
      animalPrice: money(buy(meat.animal)),
      meatPrice: money(out(meat.id)),
      animalValue: getAnimal(p.line, meat.tier)?.value,
      stationFeeRate: p.stationFee,
      baseBonus: BASE_PRODUCTION_BONUS,
      cityBonus,
      customBonus: p.customBonus,
      useFocus: p.focus,
      availableFocus: p.availableFocus,
      focusNodes: meat.fx,
      levels,
    });
    return { activity: "butchering", result, rows, ids: allIds, mode: prefs.pricingMode, cityBonus, meatId: meat.id, animalId: meat.animal };
  }
  const animal = getAnimal(p.line, p.tier);
  const feed = getFeed(p.feed);
  if (!animal || !feed) return null;
  if (p.activity === "products") {
    const cityYield = cityYieldBonus(p.location, animal.grown);
    const result = calculateProducts({
      ...terms,
      animal,
      quantity: p.quantity,
      cycles: p.cycles,
      feedNutrition: feed.nutrition,
      feedId: feed.id,
      feedPrice: money(buy(feed.id)),
      productPrice: animal.produce ? money(out(animal.produce.item)) : null,
      yieldBonus: p.applyYieldBonus ? cityYield : 0,
    });
    if (!result) return null;
    return { activity: "products", result, rows, ids: allIds, mode: prefs.pricingMode, yieldBonus: p.applyYieldBonus ? cityYield : 0, cityYield };
  }
  const result = calculateRaising({
    ...terms,
    animal,
    quantity: p.quantity,
    feedNutrition: feed.nutrition,
    feedId: feed.id,
    babyPrice: money(buy(animal.baby)),
    feedPrice: money(buy(feed.id)),
    grownPrice: money(out(animal.grown)),
    includeOffspring: p.includeOffspring,
  });
  return { activity: "raise", result, rows, ids: allIds, mode: prefs.pricingMode, offspringNote: p.includeOffspring, yieldNote: null };
}
