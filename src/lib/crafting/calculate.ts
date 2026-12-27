import constants from "@/data/albion-constants.json";
import type { FocusNodeBonus } from "@/lib/albion/recipes";
import type { ResolvedPrice } from "@/lib/market/pricing";

/**
 * Profit model shared by the crafting and refining calculators. Pure functions: the same inputs
 * always give the same numbers. Callers turn a recipe into `ingredients`, `baseFocus` and
 * `focusNodes`; nothing here depends on where the recipe came from.
 *
 * Where each number comes from (see docs/VERIFICATION.md)
 *  - Resource return rate = PB / (100 + PB), PB in percentage points (official wiki formula).
 *  - PB = base city bonus (18) + the city's bonus for this item or resource (crafting 15, refining
 *    40) + Focus + an optional bonus the user enters. The city bonuses are in craftingmodifiers.json.
 *    Focus adds 59 points: ActionFocus.CraftingEfficiency in gamedata.json (constants file).
 *  - Focus cost = base cost / C^(sum of level x bonus), where C = ActionFocus.costreductionconstant
 *    in gamedata.json. C is 2^(1/100), so the cost halves for every 100 units, which players know as
 *    "every 10,000 Focus efficiency halves the cost" (efficiency = units x 100).
 *  - Station fee = item value x nutrition factor x items x fee per 100 nutrition / 100. The factor is
 *    ItemValueToNutrition in gamedata.json. The fee formula is from an official developer post.
 *  - Only ingredients the game marks as returnable are returned (maxreturnamount="0" in items.json
 *    means never): artifacts, tokens and base items.
 *
 * Everything that depends on chance or on the market is an expectation, not a promise: the game
 * rolls resource returns per craft, and prices change.
 */
/** Production bonus Focus adds, in percentage points (game data: 0.59). */
export const FOCUS_PRODUCTION_BONUS = Math.round(constants.focusProductionBonus * 100 * 1e6) / 1e6;
/** Nutrition per point of item value (game data). */
export const NUTRITION_PER_ITEM_VALUE = constants.itemValueToNutrition;
/** Focus cost is divided by this for each unit of (level x bonus). Game data; equals 2^(1/100). */
export const FOCUS_COST_REDUCTION_CONSTANT = constants.focusCostReductionConstant;
/** Game data stores bonuses as 0.3 / 2.5 per level; players see 30 / 250 efficiency points. */
export const EFFICIENCY_POINTS_PER_DATA_UNIT = 100;
/** Highest tier that can be crafted for free, without a station fee (game data). */
export const FREE_CRAFTING_MAX_TIER = constants.freeCraftingMaxTier;

export type SaleMethod = "order" | "instant";
export type MaterialBasis = "sell" | "buy";

/** Return rate as a fraction (0.479 = 47.9%) from a production bonus in percentage points. */
export function returnRate(productionBonus: number): number {
  return productionBonus / (100 + productionBonus);
}

export type ProductionBonus = { base: number; city: number; focus: number; custom: number; total: number };

export function productionBonus(opts: { base: number; city: number; focus: boolean; custom: number }): ProductionBonus {
  const focus = opts.focus ? FOCUS_PRODUCTION_BONUS : 0;
  return { base: opts.base, city: opts.city, focus, custom: opts.custom, total: opts.base + opts.city + focus + opts.custom };
}

export type FocusContribution = { nodeId: string; level: number; perLevel: number; points: number };

/** Efficiency points an item receives from the user's Destiny Board levels at the given tier. */
export function focusEfficiency(
  fx: readonly FocusNodeBonus[],
  levels: Readonly<Record<string, number>>,
  tier: number,
): { points: number; contributions: FocusContribution[] } {
  const contributions: FocusContribution[] = [];
  for (const [nodeId, perLevel, minTier, maxTier] of fx) {
    const level = levels[nodeId] ?? 0;
    if (level <= 0 || tier < minTier || tier > maxTier) continue;
    contributions.push({ nodeId, level, perLevel, points: level * perLevel * EFFICIENCY_POINTS_PER_DATA_UNIT });
  }
  return { points: contributions.reduce((s, c) => s + c.points, 0), contributions };
}

export function focusCost(baseCost: number, efficiencyPoints: number): number {
  return baseCost / FOCUS_COST_REDUCTION_CONSTANT ** (efficiencyPoints / EFFICIENCY_POINTS_PER_DATA_UNIT);
}

export type CraftingIngredient = {
  /** Market item id, for example "T4_METALBAR_LEVEL1@1". */
  id: string;
  /** Quantity per craft. */
  n: number;
  /** The game returns this ingredient. False for artifacts, tokens and base items. */
  returnable: boolean;
  /** Item value from the game data, or null when it has none (the station fee is then unknown). */
  itemValue: number | null;
  /** Free label for the UI, for example "raw" or "additional" in refining. */
  tag?: string;
};

export type CraftingInput = {
  ingredients: CraftingIngredient[];
  /** Items produced per craft. */
  outputPerCraft: number;
  /** Base Focus cost per craft, or null when the recipe has no Focus cost. */
  baseFocus: number | null;
  focusNodes: readonly FocusNodeBonus[];
  /** Item or resource tier, used to decide which Focus bonuses apply. */
  tier: number;
  /** City bonus before specialties, in percentage points. */
  baseBonus: number;
  /** The city's bonus for this item or resource, in percentage points. 0 when it has none. */
  cityBonus: number;
  /** Number of crafts. */
  crafts: number;
  /** Silver per 100 nutrition charged by the station. */
  stationFeeRate: number;
  useFocus: boolean;
  availableFocus: number;
  /** Extra production bonus the user enters (for example a daily or hideout bonus), in percentage points. */
  customBonus: number;
  saleMethod: SaleMethod;
  salesTaxPercent: number;
  setupFeePercent: number;
  levels: Readonly<Record<string, number>>;
  /** Resolved prices by ingredient market id. */
  materialPrices: Readonly<Record<string, ResolvedPrice | null | undefined>>;
  productPrice: ResolvedPrice | null | undefined;
  productId: string;
};

export type MaterialRow = {
  id: string;
  tag?: string;
  perCraft: number;
  total: number;
  /** Whether the game returns this ingredient. */
  returnable: boolean;
  unitPrice: number | null;
  price: ResolvedPrice | null;
  /** Expected quantity returned with the chosen Focus plan. */
  returnedQty: number;
  grossCost: number | null;
  returnedValue: number | null;
};

export type Scenario = {
  grossMaterialCost: number;
  returnedValue: number;
  effectiveMaterialCost: number;
  stationFee: number;
  grossRevenue: number;
  salesTax: number;
  setupFee: number;
  netRevenue: number;
  netProfit: number;
};

export type MissingPrice = { id: string; role: "material" | "product" };

export type CraftingResult = {
  crafts: number;
  itemsPerCraft: number;
  items: number;
  materials: MaterialRow[];
  rates: {
    withoutFocus: { bonus: ProductionBonus; rate: number };
    withFocus: { bonus: ProductionBonus; rate: number };
  };
  focus: {
    /** The recipe has a Focus cost. */
    available: boolean;
    enabled: boolean;
    basePerCraft: number | null;
    efficiencyPoints: number;
    contributions: FocusContribution[];
    perCraft: number | null;
    craftsWithFocus: number;
    craftsWithoutFocus: number;
    /** Focus spent by the chosen plan. */
    totalFocus: number;
    /** Focus it would take to craft every item with Focus. */
    totalFocusForAll: number | null;
    limitedByFocus: boolean;
  };
  station: {
    /** Item value of one crafted item, or null when an ingredient has no value in the game data. */
    itemValue: number | null;
    /** True when the item value is unknown and the fee rate is 0, so the fee counts as 0 without being worked out. */
    feeNotIncluded: boolean;
    nutritionPerItem: number | null;
    feePerCraft: number | null;
    total: number | null;
  };
  /** Null when a price or an item value is missing. */
  profit: null | {
    plan: Scenario;
    baseline: Scenario;
    perItem: number;
    total: number;
    /** Plan profit minus the profit of crafting everything without Focus. */
    incrementalFromFocus: number;
    /** Incremental profit divided by Focus spent. Null when no Focus is spent. */
    silverPerFocus: number | null;
  };
  missingPrices: MissingPrice[];
  /** Why profit could not be calculated, besides missing prices. */
  unavailable: "no_item_value" | null;
};

const priceFor = (r: ResolvedPrice | null | undefined) => (r && r.effective !== null ? r.effective : null);

export function calculateCrafting(input: CraftingInput): CraftingResult {
  const { crafts } = input;
  const out = input.outputPerCraft;
  const items = crafts * out;

  // Return rates
  const bonusFor = (focus: boolean) => productionBonus({ base: input.baseBonus, city: input.cityBonus, focus, custom: input.customBonus });
  const noFocusBonus = bonusFor(false);
  const focusBonus = bonusFor(true);
  const rrr0 = returnRate(noFocusBonus.total);
  const rrrF = returnRate(focusBonus.total);

  // Focus
  const base = input.baseFocus;
  const eff = focusEfficiency(input.focusNodes, input.levels, input.tier);
  const perCraft = base === null ? null : focusCost(base, eff.points);
  let craftsWithFocus = 0;
  if (input.useFocus && perCraft !== null) {
    craftsWithFocus = perCraft <= 0 ? crafts : Math.min(crafts, Math.floor(input.availableFocus / perCraft));
  }
  const craftsWithoutFocus = crafts - craftsWithFocus;
  const totalFocus = perCraft === null ? 0 : craftsWithFocus * perCraft;

  // Materials
  const missing: MissingPrice[] = [];
  const materials: MaterialRow[] = input.ingredients.map((ing) => {
    const price = input.materialPrices[ing.id] ?? null;
    const unit = priceFor(price);
    if (unit === null) missing.push({ id: ing.id, role: "material" });
    const total = ing.n * crafts;
    const returnedQty = ing.returnable ? ing.n * (craftsWithFocus * rrrF + craftsWithoutFocus * rrr0) : 0;
    return {
      id: ing.id,
      tag: ing.tag,
      perCraft: ing.n,
      total,
      returnable: ing.returnable,
      unitPrice: unit,
      price,
      returnedQty,
      grossCost: unit === null ? null : unit * total,
      returnedValue: unit === null ? null : unit * returnedQty,
    };
  });

  const productUnit = priceFor(input.productPrice);
  if (productUnit === null) missing.push({ id: input.productId, role: "product" });

  // Station fee
  let itemValue: number | null = 0;
  for (const ing of input.ingredients) {
    if (ing.itemValue === null) {
      itemValue = null;
      break;
    }
    itemValue += ing.itemValue * ing.n;
  }
  if (itemValue !== null) itemValue /= out;
  const nutritionPerItem = itemValue === null ? null : itemValue * NUTRITION_PER_ITEM_VALUE;
  // With a fee rate of 0 the fee is 0 whatever the item value is, so the profit stays available.
  const feeNotIncluded = itemValue === null && input.stationFeeRate === 0;
  const feePerCraft = nutritionPerItem === null ? (feeNotIncluded ? 0 : null) : (nutritionPerItem * out * input.stationFeeRate) / 100;
  const stationTotal = feePerCraft === null ? null : feePerCraft * crafts;

  const result: CraftingResult = {
    crafts,
    itemsPerCraft: out,
    items,
    materials,
    rates: {
      withoutFocus: { bonus: noFocusBonus, rate: rrr0 },
      withFocus: { bonus: focusBonus, rate: rrrF },
    },
    focus: {
      available: base !== null,
      enabled: input.useFocus && base !== null,
      basePerCraft: base,
      efficiencyPoints: eff.points,
      contributions: eff.contributions,
      perCraft,
      craftsWithFocus,
      craftsWithoutFocus,
      totalFocus,
      totalFocusForAll: perCraft === null ? null : perCraft * crafts,
      limitedByFocus: input.useFocus && perCraft !== null && craftsWithFocus < crafts,
    },
    station: { itemValue, nutritionPerItem, feePerCraft, total: stationTotal, feeNotIncluded },
    profit: null,
    missingPrices: missing,
    unavailable: stationTotal === null ? "no_item_value" : null,
  };

  if (missing.length > 0 || stationTotal === null || productUnit === null) return result;

  const gross = materials.reduce((s, m) => s + (m.grossCost ?? 0), 0);
  const revenue = productUnit * items;
  const salesTax = (revenue * input.salesTaxPercent) / 100;
  const setupFee = input.saleMethod === "order" ? (revenue * input.setupFeePercent) / 100 : 0;

  const scenario = (returnedFor: (m: MaterialRow) => number): Scenario => {
    const returned = materials.reduce((s, m) => s + (m.unitPrice ?? 0) * returnedFor(m), 0);
    const netRevenue = revenue - salesTax - setupFee;
    return {
      grossMaterialCost: gross,
      returnedValue: returned,
      effectiveMaterialCost: gross - returned,
      stationFee: stationTotal,
      grossRevenue: revenue,
      salesTax,
      setupFee,
      netRevenue,
      netProfit: netRevenue - (gross - returned) - stationTotal,
    };
  };

  const plan = scenario((m) => m.returnedQty);
  const baseline = scenario((m) => (m.returnable ? m.perCraft * crafts * rrr0 : 0));
  const incremental = plan.netProfit - baseline.netProfit;

  result.profit = {
    plan,
    baseline,
    perItem: plan.netProfit / items,
    total: plan.netProfit,
    incrementalFromFocus: incremental,
    silverPerFocus: totalFocus > 0 ? incremental / totalFocus : null,
  };
  return result;
}
