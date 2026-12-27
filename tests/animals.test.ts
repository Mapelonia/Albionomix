import { describe, expect, it } from "vitest";
import { calculateButchering, calculateProducts, calculateRaising } from "@/lib/animals/calculate";
import { animals, butcherCityBonus, cityYieldBonus, getAnimal, getFeed, getMeatRecipe } from "@/lib/animals/data";
import { animalFormOptions, parseAnimalParams } from "@/lib/animals/options";
const defaults = { server: "europe" as const, location: "Martlock", stationFee: 0, availableFocus: 10000 };
const terms = { saleMethod: "order" as const, salesTaxPercent: 4, setupFeePercent: 2.5 };
describe("animal data", () => {
  it("has every animal line with a grown form, growth time and nutrition", () => {
    expect(new Set(animals.map((a) => a.line))).toEqual(new Set(["horse", "ox", "chicken", "goat", "goose", "sheep", "pig", "cow"]));
    for (const a of animals) {
      expect(a.growSeconds, a.baby).toBeGreaterThan(0);
      expect(a.growNutrition, a.baby).toBe(Math.round(a.growSeconds / a.babyFood.secondsPer));
    }
  });
  it("gives an adult a full stomach per production cycle", () => {
    for (const a of animals.filter((x) => x.produce && x.grownFood)) {
      expect(a.grownFood!.max, a.grown).toBeCloseTo(a.produce!.cycleSeconds / a.grownFood!.secondsPer, 0);
    }
  });
  it("feeds with plants that all give the same nutrition", () => {
    expect(getFeed("T1_CARROT")?.nutrition).toBe(48);
  });
  it("reads city bonuses from the game data", () => {
    expect(cityYieldBonus("Lymhurst", "T5_FARM_GOOSE_GROWN")).toBe(0.1);
    expect(cityYieldBonus("Caerleon", "T5_FARM_GOOSE_GROWN")).toBe(0);
    expect(butcherCityBonus("Thetford", "pig")).toBe(10);
    expect(butcherCityBonus("Thetford", "cow")).toBe(0);
  });
  it("lists six butchering recipes that give product back", () => {
    const options = animalFormOptions();
    expect(options.butchering).toHaveLength(6);
    for (const b of options.butchering) {
      const m = getMeatRecipe(b.line)!;
      expect(m.productReturn).toBe(true);
      expect(m.out).toBe(18);
      expect(m.f).toBe(38);
    }
  });
});
describe("raising", () => {
  const horse = getAnimal("horse", 3)!;
  const base = { ...terms, animal: horse, quantity: 2, feedNutrition: 48, feedId: "T1_CARROT", babyPrice: 1000, feedPrice: 10, grownPrice: 5000, includeOffspring: true };
  it("feeds the nutrition a baby eats while growing", () => {
    const r = calculateRaising(base);
    expect(horse.growNutrition).toBe(480);
    expect(r.feedItems).toBe(20);
    expect(r.feedCost).toBe(200);
    expect(r.babyCost).toBe(2000);
    expect(r.growHours).toBeCloseTo(44, 5);
  });
  it("adds expected offspring, takes tax and fees, and divides by animals and hours", () => {
    const r = calculateRaising(base);
    const offspring = 2 * 0.84 * 1000;
    const gross = 10000 + offspring;
    expect(r.grossRevenue).toBeCloseTo(gross, 6);
    expect(r.netProfit).toBeCloseTo(gross - gross * 0.04 - gross * 0.025 - 2200, 6);
    expect(r.profitPerAnimal).toBeCloseTo(r.netProfit! / 2, 6);
    expect(r.profitPerAnimalHour).toBeCloseTo(r.profitPerAnimal! / 44, 6);
  });
  it("can leave offspring out and skips the setup fee on an instant sale", () => {
    const r = calculateRaising({ ...base, includeOffspring: false, saleMethod: "instant" });
    expect(r.offspringExpected).toBe(0);
    expect(r.setupFee).toBe(0);
    expect(r.netProfit).toBeCloseTo(10000 - 400 - 2200, 6);
  });
  it("gives no profit and names what is missing when a price is unknown", () => {
    const r = calculateRaising({ ...base, feedPrice: null });
    expect(r.netProfit).toBeNull();
    expect(r.missing.map((m) => m.id)).toEqual(["T1_CARROT"]);
  });
});
describe("animal products", () => {
  const goose = getAnimal("goose", 5)!;
  const input = { ...terms, animal: goose, quantity: 10, cycles: 2, feedNutrition: 48, feedId: "T1_CARROT", feedPrice: 10, productPrice: 100, yieldBonus: 0 };
  it("uses the average of the range times its chance, and one full stomach per cycle", () => {
    const r = calculateProducts(input)!;
    expect(r.perCycle).toBe(9);
    expect(r.totalItems).toBe(180);
    expect(r.feedItems).toBe(360);
    expect(r.hours).toBe(44);
    expect(r.netProfit).toBeCloseTo(180 * 100 * (1 - 0.04 - 0.025) - 3600, 6);
  });
  it("applies a yield bonus only when asked", () => {
    expect(calculateProducts({ ...input, yieldBonus: 0.1 })!.totalItems).toBeCloseTo(198, 6);
  });
  it("has no product for pigs", () => {
    expect(calculateProducts({ ...input, animal: getAnimal("pig", 7)! })).toBeNull();
  });
});
describe("butchering", () => {
  const meat = getMeatRecipe("chicken")!;
  const base = {
    ...terms,
    recipe: meat,
    animalId: meat.animal,
    meatId: meat.id,
    tier: meat.tier,
    quantity: 10,
    animalPrice: 100,
    meatPrice: 20,
    animalValue: getAnimal("chicken", 3)?.value,
    stationFeeRate: 0,
    baseBonus: 18,
    cityBonus: 10,
    customBonus: 0,
    useFocus: false,
    availableFocus: 0,
    focusNodes: meat.fx,
    levels: {},
  };
  it("estimates product returned as output divided by one minus the return rate", () => {
    const r = calculateButchering(base);
    const rate = 28 / 128;
    expect(r.withoutFocus.returnRate).toBeCloseTo(rate, 9);
    expect(r.expectedMeat).toBeCloseTo((18 / (1 - rate)) * 10, 6);
    expect(r.netProfit).toBeCloseTo(r.grossRevenue! * (1 - 0.04 - 0.025) - 1000, 6);
    expect(r.silverPerFocus).toBeNull();
  });
  it("spends the Focus it has, and reports the extra profit per Focus", () => {
    const levels = { FARM_COOK_MEAT: 100 };
    const r = calculateButchering({ ...base, useFocus: true, availableFocus: 100000, levels });
    expect(r.focusPerCraft).not.toBeNull();
    expect(r.focusPerCraft!).toBeLessThan(38);
    expect(r.craftsWithFocus).toBe(10);
    expect(r.incrementalFocusProfit!).toBeGreaterThan(0);
    expect(r.silverPerFocus!).toBeCloseTo(r.incrementalFocusProfit! / r.totalFocus, 9);
  });
  it("limits Focus crafts by the Focus available", () => {
    const r = calculateButchering({ ...base, useFocus: true, availableFocus: 80 });
    expect(r.craftsWithFocus).toBe(Math.floor(80 / 38));
  });
});
describe("animal form parameters", () => {
  it("falls back to defaults for hand-edited values", () => {
    const { params, submitted, error } = parseAnimalParams({ act: "nope", animal: "dragon", tier: "99", qty: "x" }, defaults);
    expect(submitted).toBe(true);
    expect(params.line).toBe("");
    expect(error).not.toBeNull();
  });
  it("accepts a valid choice and snaps the tier to one that exists", () => {
    const { params, error } = parseAnimalParams({ act: "mounts", animal: "horse", tier: "2", qty: "5", loc: "Caerleon" }, defaults);
    expect(error).toBeNull();
    expect(params).toMatchObject({ activity: "mounts", line: "horse", tier: 3, quantity: 5, location: "Caerleon", sellCity: "Caerleon" });
  });
  it("only allows animals that produce something for animal products", () => {
    expect(parseAnimalParams({ act: "products", animal: "pig" }, defaults).error).not.toBeNull();
    expect(parseAnimalParams({ act: "products", animal: "goose" }, defaults).error).toBeNull();
  });
  it("takes the meat tier from the animal when butchering", () => {
    expect(parseAnimalParams({ act: "butchering", animal: "pig" }, defaults).params.tier).toBe(7);
  });
});
