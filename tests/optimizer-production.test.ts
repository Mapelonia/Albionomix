import { describe, expect, it } from "vitest";
import { getTierRecipe } from "@/lib/albion/recipes";
import { findOpportunities } from "@/lib/optimizer/engine";
import type { OptimizerFilters, OptimizerSettings } from "@/lib/optimizer/types";
import { cellKey, type PriceCell, type ResolvedPrice } from "@/lib/market/pricing";
const NOW = Date.parse("2025-01-01T12:00:00Z");
const resolved = (type: "sell" | "buy", effective: number): ResolvedPrice => ({
  type,
  effective,
  source: "manual",
  automatic: { price: null, observedAt: null } as never,
  manual: { price: effective, updatedAt: new Date(NOW) },
  manualUnused: false,
  automaticUnused: false,
});
const cell = (itemId: string, city: string, price: number): PriceCell => ({
  itemId,
  city,
  quality: 1,
  sell: resolved("sell", price),
  buy: resolved("buy", price),
  spread: 0,
  fetchedAt: null,
});
const settings: OptimizerSettings = {
  mode: "manual",
  salesTaxPercent: 4,
  setupFeePercent: 2.5,
  craftingStationFee: 0,
  refiningStationFee: 0,
  preferredCraftCity: "Caerleon",
  preferredRefineCity: "Martlock",
  now: NOW,
};
const filters = (over: Partial<OptimizerFilters>): OptimizerFilters => ({
  server: "europe",
  activity: "crafting",
  itemGroup: "",
  resource: "",
  tier: null,
  enchant: null,
  city: "Caerleon",
  sellCity: "Caerleon",
  profitableOnly: false,
  availableFocus: 100000,
  maxCrafts: 1000,
  maxAgeHours: null,
  sort: "spf",
  saleMethod: "order",
  materialBasis: "sell",
  ...over,
});
function pricesFor(base: string, tier: number, enchant: number, productId: string, extraIds: string[] = []) {
  const recipe = getTierRecipe(base, tier)!;
  const ids = [...recipe.i.map((i) => i.i), ...extraIds];
  const map = new Map<string, PriceCell>();
  for (const id of ids) map.set(cellKey(id, "Caerleon", 1), cell(id, "Caerleon", 10));
  map.set(cellKey(productId, "Caerleon", 1), cell(productId, "Caerleon", 5000));
  return map;
}
describe("Focus Optimizer with food and potions", () => {
  it("ranks a food recipe with the cooking specializations", () => {
    const prices = pricesFor("MEAL_OMELETTE", 5, 0, "T5_MEAL_OMELETTE");
    const result = findOpportunities(
      { prices, craftingLevels: { FARM_COOK: 100, FARM_COOK_OMELETTE: 100 }, refiningLevels: {} },
      settings,
      filters({ itemGroup: "food/omelettes", tier: 5, enchant: 0 }),
    );
    const row = result.opportunities.find((o) => o.ref === "MEAL_OMELETTE");
    expect(row).toBeDefined();
    expect(row!.category).toBe("Food");
    expect(row!.silverPerFocus).toBeGreaterThan(0);
    // Incremental Focus profit is profit with Focus minus profit without.
    expect(row!.incrementalProfit).toBeCloseTo(row!.netProfit - row!.profitWithoutFocus, 6);
    expect(row!.silverPerFocus).toBeCloseTo(row!.incrementalProfit / row!.focusConsumed, 6);
  });
  it("leaves out enchanted potions whose extra ingredient has no item value, and counts them as unsupported", () => {
    const prices = pricesFor("POTION_HEAL", 4, 1, "T4_POTION_HEAL@1", ["T1_ALCHEMY_EXTRACT_LEVEL1"]);
    prices.set(cellKey("T4_POTION_HEAL", "Caerleon", 1), cell("T4_POTION_HEAL", "Caerleon", 5000));
    const result = findOpportunities(
      { prices, craftingLevels: {}, refiningLevels: {} },
      settings,
      filters({ activity: "crafting", query: "healing potion", tier: 4 }),
    );
    const enchants = result.opportunities.filter((o) => o.ref === "POTION_HEAL").map((o) => o.enchant);
    expect(enchants).not.toContain(1);
    expect(result.excluded.unsupported).toBeGreaterThan(0);
  });
  it("keeps animals out of the ranking, because pasture Focus is not modeled", () => {
    const result = findOpportunities({ prices: new Map(), craftingLevels: {}, refiningLevels: {} }, settings, filters({ itemGroup: "mounts" }));
    expect(result.opportunities.every((o) => !/FARM_/.test(o.ref))).toBe(true);
  });
});
