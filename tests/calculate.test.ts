import { describe, expect, it } from "vitest";
import constants from "@/data/albion-constants.json";
import {
  FOCUS_COST_REDUCTION_CONSTANT,
  FOCUS_PRODUCTION_BONUS,
  focusCost,
  productionBonus,
  returnRate,
} from "@/lib/crafting/calculate";

const pct = (x: number) => x * 100;

describe("game constants (generated from ao-bin-dumps gamedata.json)", () => {
  it("has the values read from the dump", () => {
    expect(constants.itemValueToNutrition).toBe(0.1125);
    expect(constants.focusProductionBonus).toBe(0.59);
    expect(constants.freeCraftingMaxTier).toBe(2);
    expect(constants.marketSetupFee).toBe(0.025);
    expect(constants.marketTransactionTax).toBe(0.08);
  });
  it("cost reduction constant equals 2^(1/100), halving per 10,000 points", () => {
    expect(FOCUS_COST_REDUCTION_CONSTANT).toBeCloseTo(2 ** (1 / 100), 10);
    expect(focusCost(1000, 10000)).toBeCloseTo(500, 3);
  });
  it("focus production bonus is 59 percentage points", () => {
    expect(FOCUS_PRODUCTION_BONUS).toBe(59);
  });
});

describe("resource return rate", () => {
  it.each([
    [18, 15.254],
    [33, 24.812],
    [58, 36.709],
    [77, 43.503],
    [92, 47.917],
    [117, 53.917],
  ])("bonus %d gives %d%%", (bonus, expected) => {
    expect(pct(returnRate(bonus))).toBeCloseTo(expected, 2);
  });
  it("adds base, city, focus and custom bonuses", () => {
    expect(productionBonus({ base: 18, city: 40, focus: true, custom: 0 }).total).toBe(18 + 40 + 59);
    expect(productionBonus({ base: 18, city: 0, focus: false, custom: 5 }).total).toBe(23);
  });
});

describe("focus cost", () => {
  it("is unchanged with zero efficiency", () => {
    expect(focusCost(1286, 0)).toBeCloseTo(1286, 6);
  });
  it("decreases as efficiency grows", () => {
    expect(focusCost(1286, 5000)).toBeLessThan(focusCost(1286, 1000));
  });
});
