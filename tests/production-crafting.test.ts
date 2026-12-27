import { describe, expect, it } from "vitest";
import { buildItemId, getFamily } from "@/lib/albion/items";
import {
  cityCraftingBonus,
  getRecipeFamily,
  getTierRecipe,
  ingredientValue,
  marketIngredientId,
  recipeIngredients,
  stationFeeKnown,
} from "@/lib/albion/recipes";
import { calculateCrafting } from "@/lib/crafting/calculate";
import { craftingItemOptions } from "@/lib/crafting/options";
import { pathTo } from "@/lib/crafting/equipment-tree";
import production from "@/data/albion-production.json";
describe("food and potion recipes", () => {
  it("adds exactly one extra ingredient per enchantment level", () => {
    let checked = 0;
    for (const [base, fam] of Object.entries(production.families as Record<string, { tiers: Record<string, { i: unknown[]; x?: Record<string, unknown[]> }> }>)) {
      for (const [tier, r] of Object.entries(fam.tiers)) {
        for (const [level, extra] of Object.entries(r.x ?? {})) {
          expect(extra, `${base} T${tier}@${level}`).toHaveLength(1);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
  it("builds the ingredient list and market ids of an enchanted potion", () => {
    const r = getTierRecipe("POTION_HEAL", 4)!;
    expect(recipeIngredients(r, 0)).toHaveLength(2);
    const enchanted = recipeIngredients(r, 2);
    expect(enchanted.map((i) => i.i)).toEqual(["T4_BURDOCK", "T3_EGG", "T1_ALCHEMY_EXTRACT_LEVEL2"]);
    expect(enchanted[2].n).toBe(15);
    // Extracts and fish sauce are listed without an "@n" suffix by the market service.
    expect(marketIngredientId(enchanted[2], 2)).toBe("T1_ALCHEMY_EXTRACT_LEVEL2");
    expect(buildItemId({ b: "POTION_HEAL" }, 4, 2)).toBe("T4_POTION_HEAL@2");
  });
  it("marks enchantment levels whose extra ingredient has no item value", () => {
    const r = getTierRecipe("POTION_HEAL", 4)!;
    expect(stationFeeKnown(r, 0)).toBe(true);
    expect(stationFeeKnown(r, 1)).toBe(false);
    expect(ingredientValue(r.i[0], 0)).toBeGreaterThan(0);
    const food = getTierRecipe("MEAL_STEW", 4)!;
    expect(stationFeeKnown(food, 3)).toBe(true);
  });
  it("uses the Caerleon food bonus and the Brecilien potion bonus", () => {
    expect(getRecipeFamily("MEAL_OMELETTE")?.cc).toBe("food");
    expect(getRecipeFamily("POTION_HEAL")?.cc).toBe("potion");
    expect(cityCraftingBonus("Caerleon", "food")).toBe(15);
    expect(cityCraftingBonus("Brecilien", "potion")).toBe(15);
    expect(cityCraftingBonus("Martlock", "food")).toBe(0);
  });
  it("does not carry Avalon token recipes, which need an item that is not traded", () => {
    expect(getRecipeFamily("MEAL_OMELETTE_AVALON")).toBeUndefined();
    expect(production.skipped).toContain("MEAL_OMELETTE_AVALON");
  });
});
describe("crafting engine with consumables", () => {
  const run = (focus: boolean, levels: Record<string, number> = {}, feeRate = 0) => {
    const r = getTierRecipe("MEAL_OMELETTE", 5)!;
    const f = getRecipeFamily("MEAL_OMELETTE")!;
    return calculateCrafting({
      ingredients: r.i.map((i) => ({ id: i.i, n: i.n, returnable: i.r === 1, itemValue: ingredientValue(i, 0) ?? null })),
      outputPerCraft: r.out ?? 1,
      baseFocus: r.f[0],
      focusNodes: f.fx,
      tier: 5,
      baseBonus: 18,
      cityBonus: cityCraftingBonus("Caerleon", f.cc),
      crafts: 10,
      stationFeeRate: feeRate,
      useFocus: focus,
      availableFocus: 100000,
      customBonus: 0,
      saleMethod: "order",
      salesTaxPercent: 4,
      setupFeePercent: 2.5,
      levels,
      materialPrices: Object.fromEntries(
        r.i.map((i) => [i.i, { type: "sell", effective: 100, source: "manual", automatic: { price: null, observedAt: null }, manual: null, manualUnused: false, automaticUnused: false } as never]),
      ),
      productPrice: { type: "sell", effective: 1000, source: "manual", automatic: { price: null, observedAt: null }, manual: null, manualUnused: false, automaticUnused: false } as never,
      productId: "T5_MEAL_OMELETTE",
    });
  };
  it("returns 33% in Caerleon (18 base + 15 food bonus) and more with Focus", () => {
    const r = run(false);
    expect(r.rates.withoutFocus.bonus.total).toBe(33);
    expect(r.rates.withFocus.bonus.total).toBeGreaterThan(33);
  });
  it("lowers the Focus cost with the cooking specializations and reports silver per Focus", () => {
    const none = run(true);
    const spec = run(true, { FARM_COOK: 100, FARM_COOK_OMELETTE: 100 });
    expect(spec.focus.perCraft!).toBeLessThan(none.focus.perCraft!);
    expect(spec.profit!.incrementalFromFocus).toBeGreaterThan(0);
    expect(spec.profit!.silverPerFocus).toBeCloseTo(spec.profit!.incrementalFromFocus / spec.focus.totalFocus!, 6);
  });
  it("calculates a profit with an unknown item value only when the station fee rate is 0", () => {
    const r = getTierRecipe("POTION_ACID", 3)!;
    expect(r.v).toBe(0);
    const price = (effective: number) =>
      ({ type: "sell", effective, source: "manual", automatic: { price: null, observedAt: null }, manual: null, manualUnused: false, automaticUnused: false }) as never;
    const calc = (stationFeeRate: number) =>
      calculateCrafting({
        ingredients: r.i.map((i) => ({ id: i.i, n: i.n, returnable: true, itemValue: null })),
        outputPerCraft: r.out ?? 1,
        baseFocus: r.f[0],
        focusNodes: [],
        tier: 3,
        baseBonus: 18,
        cityBonus: 0,
        crafts: 1,
        stationFeeRate,
        useFocus: false,
        availableFocus: 0,
        customBonus: 0,
        saleMethod: "order",
        salesTaxPercent: 0,
        setupFeePercent: 0,
        levels: {},
        materialPrices: Object.fromEntries(r.i.map((i) => [i.i, price(10)])),
        productPrice: price(500),
        productId: "T3_POTION_ACID",
      });
    const free = calc(0);
    expect(free.station.feeNotIncluded).toBe(true);
    expect(free.unavailable).toBeNull();
    expect(free.profit).not.toBeNull();
    const charged = calc(5);
    expect(charged.station.feeNotIncluded).toBe(false);
    expect(charged.unavailable).toBe("no_item_value");
    expect(charged.profit).toBeNull();
  });
});
describe("category tree", () => {
  it("offers food and potion items in the picker with real in-game names", () => {
    const options = craftingItemOptions();
    const omelettes = options.filter((o) => o.cat === "food/omelettes");
    expect(omelettes.length).toBeGreaterThan(0);
    expect(pathTo("food/omelettes").map((n) => n.label)).toEqual(["Food", "Omelettes"]);
    expect(pathTo("potions/heal").map((n) => n.label)).toEqual(["Potions", "Healing Potions"]);
    const heal = options.find((o) => o.b === "POTION_HEAL")!;
    expect(heal.group).toBe("potions");
    expect(heal.tn?.[4]).toBe("Healing Potion");
    expect(options.find((o) => o.b === "ALCOHOL")?.cat).toBe("potions/alcohol");
    expect(options.find((o) => o.b === "MOUNT_HORSE")?.cat).toBe("mounts");
  });
  it("keeps every consumable family in the item catalog", () => {
    for (const base of Object.keys(production.families)) expect(getFamily(base), base).toBeDefined();
  });
});
