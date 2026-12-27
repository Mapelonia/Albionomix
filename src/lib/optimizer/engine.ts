import { MARKET_LOCATIONS } from "@/config/market";
import { buildItemId } from "@/lib/albion/items";
import { BASE_REFINING_BONUS, getRefiningRecipe, itemValueOf, marketIdOf, refinedProductId, refiningCities, refiningCityBonus, refiningFocusNodes, refiningLines } from "@/lib/albion/refining";
import {
  BASE_PRODUCTION_BONUS,
  cityCraftingBonus,
  craftingCities,
  getRecipeFamily,
  getTierRecipe,
  marketIngredientId,
  recipeFamilies,
  recipeIngredients,
  stationFeeKnown,
  ingredientValue,
  type FocusNodeBonus,
} from "@/lib/albion/recipes";
import {
  calculateCrafting,
  focusCost,
  focusEfficiency,
  type CraftingIngredient,
  type CraftingResult,
} from "@/lib/crafting/calculate";
import { CRAFTING_GROUPS, craftingItemOptions, MIN_TIER } from "@/lib/crafting/options";
import { matchesItemCategory } from "@/lib/optimizer/category";
import { MIN_REFINING_TIER } from "@/lib/refining/options";
import { cellKey, type PriceCell, type ResolvedPrice } from "@/lib/market/pricing";
import type {
  ExcludedCounts,
  MissingPriceRef,
  Opportunity,
  OptimizerFilters,
  OptimizerResult,
  OptimizerSettings,
} from "@/lib/optimizer/types";

/**
 * Focus optimizer. For every craftable item and refinable resource that matches the filters it
 * runs the same profit model as the calculators (`calculateCrafting`) twice in one call: with
 * Focus and without. It then ranks the results.
 *
 *   incremental Focus profit = expected profit with Focus - expected profit without Focus
 *   silver per Focus         = incremental Focus profit / Focus consumed
 *
 * Each opportunity spends the Focus budget on one recipe: crafts = min(maxCrafts, floor(budget /
 * Focus per craft)), all with Focus. Everything is computed from data passed in (cached market
 * prices, the user's manual prices, saved specializations and settings), so it is pure and fast.
 *
 * An opportunity is only reported when every number behind it is known: all material prices, at
 * least one usable selling price, a valid Focus cost, and prices no older than the chosen limit.
 * Nothing is estimated for a missing price. Items are priced at Normal quality.
 */

export type OptimizerData = {
  /** Resolved prices, keyed by cellKey(itemId, city, 1). Built from market rows and manual prices. */
  prices: ReadonlyMap<string, PriceCell>;
  craftingLevels: Readonly<Record<string, number>>;
  refiningLevels: Readonly<Record<string, number>>;
};

const MAX_RESULTS = 200;
const MAX_MISSING = 4000;
/** Revenue above this multiple of material cost is flagged for a price check. */
const SUSPICIOUS_MARGIN = 4;

type Candidate = {
  activity: "crafting" | "refining";
  ref: string;
  name: string;
  category: string;
  tier: number;
  enchant: number;
  ingredients: CraftingIngredient[];
  outputPerCraft: number;
  baseFocus: number | null;
  focusNodes: readonly FocusNodeBonus[];
  baseBonus: number;
  cityBonus: (city: string) => number;
  stationFeeRate: number;
  productId: string;
  levels: Readonly<Record<string, number>>;
};

const ageOk = (p: ResolvedPrice, now: number, maxAgeMs: number | null) =>
  p.source === "manual" || maxAgeMs === null || (p.automatic.observedAt !== null && now - p.automatic.observedAt.getTime() <= maxAgeMs);

function lookup(prices: OptimizerData["prices"], id: string, city: string, type: "sell" | "buy"): ResolvedPrice | null {
  const p = prices.get(cellKey(id, city, 1))?.[type];
  return p && p.effective !== null ? p : null;
}

export function findOpportunities(data: OptimizerData, settings: OptimizerSettings, filters: OptimizerFilters): OptimizerResult {
  const excluded: ExcludedCounts = { unsupported: 0, invalidFocus: 0, focusTooLow: 0, missingPrices: 0, stalePrices: 0, noFocusGain: 0, notProfitable: 0 };
  const missing = new Map<string, MissingPriceRef>();
  const rows: Opportunity[] = [];
  let considered = 0;

  const maxAgeMs = filters.maxAgeHours === null ? null : filters.maxAgeHours * 3_600_000;
  const sellCities: readonly string[] = filters.sellCity ? [filters.sellCity] : MARKET_LOCATIONS;

  const noteMissing = (itemId: string, city: string) => {
    if (missing.size < MAX_MISSING) missing.set(`${itemId}|${city}`, { itemId, city });
  };

  // ---- which activities and categories are in scope
  // Choosing only an item category (or only a resource category) narrows "all activities" to that one.
  const onlyCrafting = filters.activity === "all" && Boolean(filters.itemGroup) && !filters.resource;
  const onlyRefining = filters.activity === "all" && Boolean(filters.resource) && !filters.itemGroup;
  const wantCrafting = filters.activity !== "refining" && !onlyRefining;
  const wantRefining = filters.activity !== "crafting" && !onlyCrafting;

  const citiesFor = (preferred: string, all: readonly string[]) => (filters.city === "any" ? all : [filters.city || preferred]);

  // Recipes whose ingredients have no item value in the game data cannot be priced for the station fee.
  if (wantCrafting && !filters.itemGroup) {
    const cityCount = citiesFor(settings.preferredCraftCity, craftingCities).length;
    for (const fam of Object.values(recipeFamilies)) {
      for (const [t, r] of Object.entries(fam.tiers)) {
        if ((r.v === 0 || (r.nv ?? []).length > 0) && Number(t) >= MIN_TIER && (filters.tier === null || Number(t) === filters.tier)) {
          excluded.unsupported += (r.v === 0 ? r.f.length : (r.nv ?? []).length) * cityCount;
        }
      }
    }
  }

  const query = (filters.query ?? "").trim().toLowerCase();
  const matchesQuery = (...parts: string[]) => !query || parts.join(" ").toLowerCase().includes(query);

  // ---- candidates
  function* candidates(): Generator<{ c: Candidate; cities: readonly string[] }> {
    if (wantCrafting) {
      const cities = citiesFor(settings.preferredCraftCity, craftingCities);
      for (const option of craftingItemOptions()) {
        if (!matchesItemCategory(option, filters.itemGroup)) continue;
        const groupLabel = CRAFTING_GROUPS.find((g) => g.key === option.group)?.label ?? option.group;
        if (!matchesQuery(option.name, groupLabel, option.b)) continue;
        const family = getRecipeFamily(option.b);
        if (!family) continue;
        for (const { t: tier, e: maxEnchant } of option.tiers) {
          if (filters.tier !== null && tier !== filters.tier) continue;
          const recipe = getTierRecipe(option.b, tier);
          if (!recipe) continue;
          for (let enchant = 0; enchant <= maxEnchant; enchant++) {
            if (filters.enchant !== null && enchant !== filters.enchant) continue;
            if (!stationFeeKnown(recipe, enchant)) continue;
            yield {
              cities,
              c: {
                activity: "crafting",
                ref: option.b,
                name: option.name,
                category: CRAFTING_GROUPS.find((g) => g.key === option.group)?.label ?? option.group,
                tier,
                enchant,
                ingredients: recipeIngredients(recipe, enchant).map((ing) => ({
                  id: marketIngredientId(ing, enchant),
                  n: ing.n,
                  returnable: ing.r === 1,
                  itemValue: ingredientValue(ing, enchant) ?? null,
                })),
                outputPerCraft: recipe.out ?? 1,
                baseFocus: recipe.f[enchant] ?? null,
                focusNodes: family.fx,
                baseBonus: BASE_PRODUCTION_BONUS,
                cityBonus: (city) => cityCraftingBonus(city, family.cc),
                stationFeeRate: settings.craftingStationFee,
                productId: buildItemId({ b: option.b }, tier, enchant),
                levels: data.craftingLevels,
              },
            };
          }
        }
      }
    }

    if (wantRefining) {
      const cities = citiesFor(settings.preferredRefineCity, refiningCities);
      for (const line of refiningLines) {
        if (filters.resource && line.key !== filters.resource) continue;
        if (!matchesQuery(line.product, line.label, line.refined, line.raw)) continue;
        for (let tier = MIN_REFINING_TIER; tier <= 8; tier++) {
          if (filters.tier !== null && tier !== filters.tier) continue;
          const recipe = getRefiningRecipe(line, tier);
          if (!recipe) continue;
          for (let enchant = 0; enchant < recipe.f.length; enchant++) {
            if (filters.enchant !== null && enchant !== filters.enchant) continue;
            const ing = recipe.ing[String(enchant)];
            if (!ing) continue;
            yield {
              cities,
              c: {
                activity: "refining",
                ref: line.key,
                name: `${line.product}`,
                category: `${line.label} to ${line.product}`,
                tier,
                enchant,
                ingredients: ing.map((i) => ({ id: marketIdOf(i.i), n: i.n, returnable: true, itemValue: itemValueOf(i.i), tag: i.t })),
                outputPerCraft: 1,
                baseFocus: recipe.f[enchant] ?? null,
                focusNodes: refiningFocusNodes(line),
                baseBonus: BASE_REFINING_BONUS,
                cityBonus: (city) => refiningCityBonus(city, line.key),
                stationFeeRate: settings.refiningStationFee,
                productId: refinedProductId(line, tier, enchant),
                levels: data.refiningLevels,
              },
            };
          }
        }
      }
    }
  }

  for (const { c, cities } of candidates()) {
    // Unsupported: the recipe cannot be priced or has no Focus cost.
    if (c.ingredients.some((i) => i.itemValue === null)) {
      excluded.unsupported += cities.length;
      continue;
    }

    // Focus per craft, from the user's specializations.
    const eff = focusEfficiency(c.focusNodes, c.levels, c.tier);
    const perCraft = c.baseFocus === null ? null : focusCost(c.baseFocus, eff.points);
    if (perCraft === null || !Number.isFinite(perCraft) || perCraft <= 0) {
      excluded.invalidFocus += cities.length;
      continue;
    }
    if (perCraft > filters.availableFocus) {
      excluded.focusTooLow += cities.length;
      continue;
    }
    const crafts = Math.min(filters.maxCrafts, Math.floor(filters.availableFocus / perCraft));
    if (crafts < 1) {
      excluded.focusTooLow += cities.length;
      continue;
    }

    for (const craftCity of cities) {
      considered++;

      // Materials: every price must exist and be fresh enough.
      const materialPrices: Record<string, ResolvedPrice> = {};
      let lacking = false;
      let stale = false;
      for (const ing of c.ingredients) {
        const p = lookup(data.prices, ing.id, craftCity, filters.materialBasis);
        if (!p) {
          lacking = true;
          noteMissing(ing.id, craftCity);
        } else if (!ageOk(p, settings.now, maxAgeMs)) {
          stale = true;
          noteMissing(ing.id, craftCity);
        } else {
          materialPrices[ing.id] = p;
        }
      }

      // Product: the selling city with the best net revenue per item.
      let best: { city: string; price: ResolvedPrice; method: "order" | "instant"; net: number } | null = null;
      let productSeen = false;
      for (const city of sellCities) {
        const method = city === "Black Market" ? "instant" : filters.saleMethod;
        const p = lookup(data.prices, c.productId, city, method === "order" ? "sell" : "buy");
        if (!p) {
          noteMissing(c.productId, city);
          continue;
        }
        productSeen = true;
        if (!ageOk(p, settings.now, maxAgeMs)) {
          noteMissing(c.productId, city);
          continue;
        }
        const net = p.effective! * (1 - (settings.salesTaxPercent + (method === "order" ? settings.setupFeePercent : 0)) / 100);
        if (!best || net > best.net) best = { city, price: p, method, net };
      }

      if (lacking || (!best && !productSeen)) {
        excluded.missingPrices++;
        continue;
      }
      if (stale || !best) {
        excluded.stalePrices++;
        continue;
      }

      // Same engine as the calculators.
      const result: CraftingResult = calculateCrafting({
        ingredients: c.ingredients,
        outputPerCraft: c.outputPerCraft,
        baseFocus: c.baseFocus,
        focusNodes: c.focusNodes,
        tier: c.tier,
        baseBonus: c.baseBonus,
        cityBonus: c.cityBonus(craftCity),
        crafts,
        stationFeeRate: c.stationFeeRate,
        useFocus: true,
        availableFocus: filters.availableFocus,
        customBonus: 0,
        saleMethod: best.method,
        salesTaxPercent: settings.salesTaxPercent,
        setupFeePercent: settings.setupFeePercent,
        levels: c.levels,
        materialPrices,
        productPrice: best.price,
        productId: c.productId,
      });

      const p = result.profit;
      if (!p || result.missingPrices.length > 0) {
        excluded.missingPrices++;
        continue;
      }
      if (!result.focus.enabled || result.focus.craftsWithFocus !== crafts || p.silverPerFocus === null || !Number.isFinite(p.silverPerFocus)) {
        excluded.invalidFocus++;
        continue;
      }
      if (p.incrementalFromFocus <= 0) {
        excluded.noFocusGain++;
        continue;
      }
      if (filters.profitableOnly && p.total <= 0) {
        excluded.notProfitable++;
        continue;
      }

      const used = [...Object.values(materialPrices), best.price];
      const observed = used.filter((x) => x.source === "automatic" && x.automatic.observedAt).map((x) => x.automatic.observedAt!.getTime());
      rows.push({
        key: `${c.activity}|${c.ref}|${c.tier}|${c.enchant}|${craftCity}`,
        activity: c.activity,
        ref: c.ref,
        productId: c.productId,
        name: c.name,
        category: c.category,
        tier: c.tier,
        enchant: c.enchant,
        craftCity,
        sellCity: best.city,
        saleMethod: best.method,
        crafts,
        items: result.items,
        effectiveMaterialCost: p.plan.effectiveMaterialCost,
        grossMaterialCost: p.plan.grossMaterialCost,
        grossRevenue: p.plan.grossRevenue,
        netRevenue: p.plan.netRevenue,
        stationFee: p.plan.stationFee,
        focusPerCraft: result.focus.perCraft!,
        focusConsumed: result.focus.totalFocus,
        netProfit: p.total,
        profitPerItem: p.perItem,
        profitWithoutFocus: p.baseline.netProfit,
        incrementalProfit: p.incrementalFromFocus,
        silverPerFocus: p.silverPerFocus,
        oldestObservedAt: observed.length ? new Date(Math.min(...observed)) : null,
        usesManualPrice: used.some((x) => x.source === "manual"),
        checkPrices: p.plan.grossRevenue > p.plan.grossMaterialCost * SUSPICIOUS_MARGIN,
      });
    }
  }

  const by: Record<OptimizerFilters["sort"], (a: Opportunity, b: Opportunity) => number> = {
    spf: (a, b) => b.silverPerFocus - a.silverPerFocus,
    profit: (a, b) => b.netProfit - a.netProfit,
    perItem: (a, b) => b.profitPerItem - a.profitPerItem,
    focus: (a, b) => a.focusConsumed - b.focusConsumed,
  };
  // Ties fall back to the other ranking measures, then to the name, so the order is stable.
  rows.sort(
    (a, b) =>
      by[filters.sort](a, b) ||
      b.silverPerFocus - a.silverPerFocus ||
      b.netProfit - a.netProfit ||
      b.profitPerItem - a.profitPerItem ||
      a.focusConsumed - b.focusConsumed ||
      a.key.localeCompare(b.key),
  );

  return {
    opportunities: rows.slice(0, MAX_RESULTS),
    totalMatches: rows.length,
    considered,
    excluded,
    missing: [...missing.values()],
  };
}
