import {
  NUTRITION_PER_ITEM_VALUE,
  focusCost,
  focusEfficiency,
  productionBonus,
  returnRate,
} from "@/lib/crafting/calculate";
import type { FocusNodeBonus } from "@/lib/albion/recipes";
import type { Animal, MeatRecipe } from "@/lib/animals/data";
/**
 * Animal production math. It does not reuse the equipment crafting formulas: animals take time
 * instead of a crafting action, and what they eat and produce is stated per second in the game data.
 *
 *   Raising         a baby eats one nutrition unit every `secondsPer` seconds until it is grown, so
 *                   it needs growSeconds / secondsPer nutrition. A feed item gives its own nutrition.
 *   Animal products an adult eats a full stomach once per production cycle and then makes
 *                   (min..max) items with the listed chance.
 *   Butchering      one grown animal is crafted into meat. The recipe returns product, not
 *                   resources, so the expected output is estimated as out / (1 - return rate).
 *
 * Prices come in already resolved (null when unknown). A result that needs an unknown price has no
 * profit and lists what is missing. Nothing is estimated for a missing price.
 */
export type Money = number | null;
export type SaleTerms = { saleMethod: "order" | "instant"; salesTaxPercent: number; setupFeePercent: number };
export type MissingInput = { id: string; role: string };
type Sale = { gross: number; salesTax: number; setupFee: number; net: number };
function sale(gross: number, t: SaleTerms): Sale {
  const salesTax = (gross * t.salesTaxPercent) / 100;
  const setupFee = t.saleMethod === "order" ? (gross * t.setupFeePercent) / 100 : 0;
  return { gross, salesTax, setupFee, net: gross - salesTax - setupFee };
}
const known = (...v: Money[]) => v.every((x) => x !== null);
// ------------------------------------------------------------------------------ raising
export type RaiseInput = SaleTerms & {
  animal: Animal;
  quantity: number;
  /** Nutrition one feed item gives. */
  feedNutrition: number;
  feedId: string;
  babyPrice: Money;
  feedPrice: Money;
  grownPrice: Money;
  /** Count the babies an animal may produce while growing, valued at the baby price. */
  includeOffspring: boolean;
};
export type RaiseResult = {
  quantity: number;
  growHours: number;
  feedItems: number;
  feedCost: Money;
  babyCost: Money;
  totalCost: Money;
  grownCount: number;
  grownRevenue: Money;
  offspringExpected: number;
  offspringValue: Money;
  grossRevenue: Money;
  salesTax: Money;
  setupFee: Money;
  netProfit: Money;
  profitPerAnimal: Money;
  /** Profit per animal per hour of growing. */
  profitPerAnimalHour: Money;
  missing: MissingInput[];
};
export function calculateRaising(i: RaiseInput): RaiseResult {
  const a = i.animal;
  const feedItems = Math.ceil((a.growNutrition * i.quantity) / i.feedNutrition);
  const growHours = a.growSeconds / 3600;
  const offspringExpected = i.includeOffspring ? i.quantity * a.offspring.chance * a.offspring.amount : 0;
  const missing: MissingInput[] = [];
  if (i.babyPrice === null) missing.push({ id: a.baby, role: "Young animal" });
  if (i.feedPrice === null) missing.push({ id: i.feedId, role: "Feed" });
  if (i.grownPrice === null) missing.push({ id: a.grown, role: "Grown animal" });
  const babyCost = i.babyPrice === null ? null : i.babyPrice * i.quantity;
  const feedCost = i.feedPrice === null ? null : i.feedPrice * feedItems;
  const result: RaiseResult = {
    quantity: i.quantity,
    growHours,
    feedItems,
    feedCost,
    babyCost,
    totalCost: known(babyCost, feedCost) ? babyCost! + feedCost! : null,
    grownCount: i.quantity,
    grownRevenue: i.grownPrice === null ? null : i.grownPrice * i.quantity,
    offspringExpected,
    offspringValue: i.babyPrice === null ? null : offspringExpected * i.babyPrice,
    grossRevenue: null,
    salesTax: null,
    setupFee: null,
    netProfit: null,
    profitPerAnimal: null,
    profitPerAnimalHour: null,
    missing,
  };
  if (missing.length > 0) return result;
  const s = sale(result.grownRevenue! + result.offspringValue!, i);
  result.grossRevenue = s.gross;
  result.salesTax = s.salesTax;
  result.setupFee = s.setupFee;
  result.netProfit = s.net - result.totalCost!;
  result.profitPerAnimal = result.netProfit / i.quantity;
  result.profitPerAnimalHour = result.profitPerAnimal / growHours;
  return result;
}
// ---------------------------------------------------------------------- animal products
export type ProductsInput = SaleTerms & {
  animal: Animal;
  /** Adult animals. They are assumed to be owned already, so no purchase cost is counted. */
  quantity: number;
  cycles: number;
  feedNutrition: number;
  feedId: string;
  feedPrice: Money;
  productPrice: Money;
  /** City yield bonus as a fraction (0.1 = +10%), or 0 when not applied. */
  yieldBonus: number;
};
export type ProductsResult = {
  productId: string;
  quantity: number;
  cycles: number;
  hours: number;
  /** Items per animal per cycle: average of the listed range times its chance. */
  perCycle: number;
  totalItems: number;
  feedItems: number;
  feedCost: Money;
  grossRevenue: Money;
  salesTax: Money;
  setupFee: Money;
  netProfit: Money;
  profitPerAnimal: Money;
  profitPerAnimalDay: Money;
  missing: MissingInput[];
};
export function calculateProducts(i: ProductsInput): ProductsResult | null {
  const p = i.animal.produce;
  const food = i.animal.grownFood;
  if (!p || !food) return null;
  const perCycle = ((p.min + p.max) / 2) * p.chance * (1 + i.yieldBonus);
  const totalItems = perCycle * i.quantity * i.cycles;
  const feedItems = Math.ceil((food.max * i.quantity * i.cycles) / i.feedNutrition);
  const hours = (p.cycleSeconds * i.cycles) / 3600;
  const missing: MissingInput[] = [];
  if (i.feedPrice === null) missing.push({ id: i.feedId, role: "Feed" });
  if (i.productPrice === null) missing.push({ id: p.item, role: "Product" });
  const result: ProductsResult = {
    productId: p.item,
    quantity: i.quantity,
    cycles: i.cycles,
    hours,
    perCycle,
    totalItems,
    feedItems,
    feedCost: i.feedPrice === null ? null : feedItems * i.feedPrice,
    grossRevenue: null,
    salesTax: null,
    setupFee: null,
    netProfit: null,
    profitPerAnimal: null,
    profitPerAnimalDay: null,
    missing,
  };
  if (missing.length > 0) return result;
  const s = sale(totalItems * i.productPrice!, i);
  result.grossRevenue = s.gross;
  result.salesTax = s.salesTax;
  result.setupFee = s.setupFee;
  result.netProfit = s.net - result.feedCost!;
  result.profitPerAnimal = result.netProfit / i.quantity;
  result.profitPerAnimalDay = result.profitPerAnimal / (hours / 24);
  return result;
}
// ------------------------------------------------------------------------- butchering
export type ButcherInput = SaleTerms & {
  recipe: Pick<MeatRecipe, "count" | "out" | "f" | "productReturn">;
  animalId: string;
  meatId: string;
  tier: number;
  /** Animals butchered, one craft each. */
  quantity: number;
  animalPrice: Money;
  meatPrice: Money;
  /** Item value of the animal, or undefined when the game data has none. */
  animalValue: number | undefined;
  stationFeeRate: number;
  baseBonus: number;
  cityBonus: number;
  customBonus: number;
  useFocus: boolean;
  availableFocus: number;
  focusNodes: readonly FocusNodeBonus[];
  levels: Readonly<Record<string, number>>;
};
export type ButcherResult = {
  quantity: number;
  /** Meat items one craft yields before any return. */
  baseMeat: number;
  withoutFocus: { returnRate: number; meatPerCraft: number };
  withFocus: { returnRate: number; meatPerCraft: number };
  focusPerCraft: number | null;
  craftsWithFocus: number;
  totalFocus: number;
  expectedMeat: number;
  stationFee: Money;
  /** True when the fee rate is 0 and the animal has no item value, so the fee counts as 0 without being worked out. */
  feeNotIncluded: boolean;
  animalCost: Money;
  grossRevenue: Money;
  salesTax: Money;
  setupFee: Money;
  netProfit: Money;
  profitPerAnimal: Money;
  /** Profit of the plan minus profit of the same crafts without Focus. */
  incrementalFocusProfit: Money;
  silverPerFocus: Money;
  missing: MissingInput[];
  unavailable: "no_item_value" | null;
};
export function calculateButchering(i: ButcherInput): ButcherResult {
  const bonus = (focus: boolean) => productionBonus({ base: i.baseBonus, city: i.cityBonus, focus, custom: i.customBonus });
  const rate0 = returnRate(bonus(false).total);
  const rateF = returnRate(bonus(true).total);
  // The recipe returns product, so a return is more meat, not materials: out / (1 - rate) in total.
  const meat = (rate: number) => i.recipe.out / (1 - rate);
  const eff = focusEfficiency(i.focusNodes, i.levels, i.tier);
  const perCraft = i.recipe.f > 0 ? focusCost(i.recipe.f, eff.points) : null;
  const wanted = i.useFocus && perCraft !== null && perCraft > 0 ? i.quantity : 0;
  const craftsWithFocus = perCraft ? Math.min(wanted, Math.floor(i.availableFocus / perCraft)) : 0;
  const expectedMeat = craftsWithFocus * meat(rateF) + (i.quantity - craftsWithFocus) * meat(rate0);
  const missing: MissingInput[] = [];
  if (i.animalPrice === null) missing.push({ id: i.animalId, role: "Grown animal" });
  if (i.meatPrice === null) missing.push({ id: i.meatId, role: "Meat" });
  const feeNotIncluded = i.animalValue === undefined && i.stationFeeRate === 0;
  const feePerCraft = i.animalValue === undefined ? (feeNotIncluded ? 0 : null) : (i.animalValue * i.recipe.count * NUTRITION_PER_ITEM_VALUE * i.stationFeeRate) / 100;
  const stationFee = feePerCraft === null ? null : feePerCraft * i.quantity;
  const result: ButcherResult = {
    quantity: i.quantity,
    baseMeat: i.recipe.out,
    withoutFocus: { returnRate: rate0, meatPerCraft: meat(rate0) },
    withFocus: { returnRate: rateF, meatPerCraft: meat(rateF) },
    focusPerCraft: perCraft,
    craftsWithFocus,
    totalFocus: perCraft ? perCraft * craftsWithFocus : 0,
    expectedMeat,
    stationFee,
    feeNotIncluded,
    animalCost: i.animalPrice === null ? null : i.animalPrice * i.quantity,
    grossRevenue: null,
    salesTax: null,
    setupFee: null,
    netProfit: null,
    profitPerAnimal: null,
    incrementalFocusProfit: null,
    silverPerFocus: null,
    missing,
    unavailable: stationFee === null ? "no_item_value" : null,
  };
  if (missing.length > 0 || stationFee === null) return result;
  const profitOf = (meatTotal: number, crafts: number) => {
    const s = sale(meatTotal * i.meatPrice!, i);
    return s.net - i.animalPrice! * crafts - (feePerCraft ?? 0) * crafts;
  };
  const s = sale(expectedMeat * i.meatPrice!, i);
  result.grossRevenue = s.gross;
  result.salesTax = s.salesTax;
  result.setupFee = s.setupFee;
  result.netProfit = profitOf(expectedMeat, i.quantity);
  result.profitPerAnimal = result.netProfit / i.quantity;
  if (craftsWithFocus > 0) {
    const without = profitOf(i.quantity * meat(rate0), i.quantity);
    result.incrementalFocusProfit = result.netProfit - without;
    result.silverPerFocus = result.incrementalFocusProfit / result.totalFocus;
  }
  return result;
}
