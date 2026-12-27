import { describe, expect, it } from "vitest";
import { MAX_CRAFTING_QUANTITY, MAX_REFINING_QUANTITY, numericProblem, commonNumericRules, pickRemembered } from "@/lib/calculators/common";
import { parseCraftingParams } from "@/lib/crafting/options";
import { parseRefiningParams } from "@/lib/refining/options";

const craftDefaults = { server: "europe", craftCity: "Martlock", stationFee: 5, availableFocus: 10000 } as const;
const refineDefaults = { server: "europe", refineCity: "Fort Sterling", stationFee: 5, availableFocus: 10000 } as const;

describe("crafting address parsing", () => {
  it("uses account defaults when advanced values are missing", () => {
    const r = parseCraftingParams({ item: "MAIN_SWORD" }, craftDefaults);
    expect(r.error).toBeNull();
    expect(r.submitted).toBe(true);
    expect(r.params).toMatchObject({ craftCity: "Martlock", sellCity: "Martlock", stationFee: 5, availableFocus: 10000, focus: true, quantity: 1 });
    expect(r.params).toMatchObject({ pricingMode: null, salesTax: null, setupFee: null });
  });
  it("reads the advanced overrides", () => {
    const r = parseCraftingParams({ item: "MAIN_SWORD", pm: "manual", tax: "6.5", setup: "1", focus: "0" }, craftDefaults);
    expect(r.params).toMatchObject({ pricingMode: "manual", salesTax: 6.5, setupFee: 1, focus: false });
  });
  it("reports an invalid quantity instead of calculating with a default", () => {
    for (const qty of ["0", "-3", "1.5", "abc", String(MAX_CRAFTING_QUANTITY + 1)]) {
      expect(parseCraftingParams({ item: "MAIN_SWORD", qty }, craftDefaults).error, qty).toMatch(/^Quantity must be/);
    }
    expect(parseCraftingParams({ item: "MAIN_SWORD", qty: String(MAX_CRAFTING_QUANTITY) }, craftDefaults).error).toBeNull();
    expect(parseCraftingParams({ item: "MAIN_SWORD", qty: "" }, craftDefaults).error).toBeNull();
  });
  it("reports other bad numbers and unknown items", () => {
    expect(parseCraftingParams({ item: "MAIN_SWORD", tax: "99" }, craftDefaults).error).toMatch(/^Sales tax must be/);
    expect(parseCraftingParams({ item: "MAIN_SWORD", fp: "-1" }, craftDefaults).error).toMatch(/^Available Focus Points must be/);
    expect(parseCraftingParams({ item: "NOPE" }, craftDefaults).error).toMatch(/not available/);
  });
});

describe("refining address parsing", () => {
  it("accepts a valid resource and reports a bad quantity", () => {
    expect(parseRefiningParams({ line: "ore", tier: "5", qty: "20" }, refineDefaults)).toMatchObject({ submitted: true, error: null });
    expect(parseRefiningParams({ line: "ore", qty: String(MAX_REFINING_QUANTITY + 1) }, refineDefaults).error).toMatch(/^Quantity must be/);
    expect(parseRefiningParams({ line: "gold" }, refineDefaults).error).toMatch(/not available/);
  });
});

describe("remembered selection", () => {
  it("keeps only the remembered fields, trimmed and non-empty", () => {
    const kept = pickRemembered("crafting", { item: "MAIN_SWORD", qty: " 3 ", fee: "99", fp: "5", bonus: "10", pm: "", craftCity: "Martlock", server: "asia" });
    expect(kept).toEqual({ item: "MAIN_SWORD", qty: "3", craftCity: "Martlock" });
  });
  it("drops oversized values and non-strings", () => {
    expect(pickRemembered("refining", { line: "x".repeat(200), tier: 5, ench: "1" })).toEqual({ ench: "1" });
  });
});

describe("numeric problems", () => {
  it("names the field and the allowed range", () => {
    expect(numericProblem({ qty: "0" }, commonNumericRules(100))).toBe("Quantity must be between 1 and 100.");
    expect(numericProblem({ qty: "2.5" }, commonNumericRules(100))).toBe("Quantity must be a whole number between 1 and 100.");
    expect(numericProblem({ qty: "x" }, commonNumericRules(100))).toBe("Quantity must be a number between 1 and 100.");
    expect(numericProblem({ qty: "5" }, commonNumericRules(100))).toBeNull();
  });
});
