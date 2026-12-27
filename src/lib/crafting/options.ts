import { z } from "zod";
import { MAX_CRAFTING_QUANTITY, blank, commonNumericRules, first, int, num, numericProblem, percentField, pricingModeField } from "@/lib/calculators/common";
import { FREE_CRAFTING_MAX_TIER } from "@/lib/crafting/calculate";
import { LIMITS, SERVER_VALUES } from "@/config/albion";
import { MARKET_LOCATIONS } from "@/config/market";
import { familyName, itemFamilies } from "@/lib/albion/items";
import { categorize } from "@/lib/crafting/equipment-tree";
import { craftingCities, getRecipeFamily } from "@/lib/albion/recipes";
import type { CraftingDefaults, CraftingGroupKey, CraftingParams, ItemOption } from "@/lib/crafting/types";

export { MAX_CRAFTING_QUANTITY };
export { CRAFTING_GROUPS } from "@/lib/crafting/types";
export type { CraftingDefaults, CraftingGroupKey, CraftingParams, ItemOption };

const GROUP_OF_CATEGORY: Record<string, CraftingGroupKey> = {
  weapons: "weapons",
  head: "armor",
  armors: "armor",
  shoes: "armor",
  offhands: "offhand",
  bags: "bags",
  capes: "capes",
  gathering: "gathering",
  mounts: "mounts",
};
/** Group of a food, potion or ingredient family, from the recipe data. */
function consumableGroup(group: string | undefined, sub: string | null | undefined): CraftingGroupKey | null {
  if (group === "food") return "food";
  if (group === "potions") return "potions";
  if (group === "products") return sub === "alcohol" ? "potions" : "food";
  return null;
}

/** Lowest tier offered. Items up to tier 2 are crafted for free (game data), so there is nothing to optimize. */
export const MIN_TIER = FREE_CRAFTING_MAX_TIER + 1;

let cache: ItemOption[] | undefined;

/**
 * Items the calculator supports: equipment with a recipe in the game data, tier 3 and up, where
 * every ingredient has an item value (needed for the station fee).
 */
export function craftingItemOptions(): ItemOption[] {
  if (cache) return cache;
  const out: ItemOption[] = [];
  for (const fam of itemFamilies) {
    const recipe = getRecipeFamily(fam.b);
    const group = GROUP_OF_CATEGORY[fam.c] ?? (recipe ? consumableGroup(recipe.group, recipe.sub) : null);
    if (!group || !recipe) continue;
    // Equipment with an unknown item value is left out. Food, potions and mounts stay, because their
    // profit is still available when the station fee rate is 0 (see the calculator message).
    const needsValue = !(group === "food" || group === "potions" || group === "mounts");
    const tiers = Object.entries(recipe.tiers)
      .filter(([t, r]) => Number(t) >= MIN_TIER && (!needsValue || r.v !== 0))
      .map(([t, r]) => ({ t: Number(t), e: r.f.length - 1 }))
      .sort((a, b) => a.t - b.t);
    if (tiers.length === 0) continue;
    const tn = typeof fam.n === "string" ? undefined : Object.fromEntries(tiers.map((t) => [t.t, familyName(fam, t.t)]));
    const cat = categorize(fam.c, fam.s, fam.b, recipe.sub) ?? "";
    if (!cat && !needsValue) continue;
    out.push({
      b: fam.b,
      name: familyName(fam, tiers[0].t),
      group,
      tiers,
      q: Boolean(fam.q),
      cat,
      ...(tn ? { tn } : {}),
    });
  }
  cache = out.sort((a, b) => a.name.localeCompare(b.name));
  return cache;
}

export function findOption(base: string): ItemOption | undefined {
  return craftingItemOptions().find((o) => o.b === base);
}

const text = z.preprocess((v) => (typeof v === "string" ? v : undefined), z.string().max(64).optional());

const raw = z.object({
  server: z.enum(SERVER_VALUES).optional().catch(undefined),
  item: text,
  tier: int(1, 8),
  ench: int(0, 4),
  quality: int(1, 5),
  qty: int(1, MAX_CRAFTING_QUANTITY),
  craftCity: z.preprocess(blank, z.enum(craftingCities as [string, ...string[]]).optional().catch(undefined)),
  sellCity: z.preprocess(blank, z.enum(MARKET_LOCATIONS).optional().catch(undefined)),
  fee: int(0, LIMITS.stationFeeMax),
  focus: z.enum(["0", "1"]).optional().catch(undefined),
  fp: int(0, LIMITS.focusMax),
  bonus: num(0, 500),
  sale: z.enum(["order", "instant"]).optional().catch(undefined),
  basis: z.enum(["sell", "buy"]).optional().catch(undefined),
  pm: pricingModeField,
  tax: percentField,
  setup: percentField,
});

/**
 * Reads the calculator form from the page address. Anything invalid falls back to a default, so a
 * hand-edited URL can never break the page. `submitted` is true when an item was chosen.
 */
export function parseCraftingParams(
  input: Record<string, unknown>,
  defaults: CraftingDefaults,
): { params: CraftingParams; submitted: boolean; error: string | null } {
  const r = raw.parse(Object.fromEntries(Object.keys(raw.shape).map((k) => [k, first(input, k)])));

  const option = r.item ? findOption(r.item) : undefined;
  const tierInfo = option?.tiers.find((t) => t.t === r.tier) ?? option?.tiers.find((t) => t.t >= 4) ?? option?.tiers[0];
  const tier = tierInfo?.t ?? 4;
  const enchant = Math.min(r.ench ?? 0, tierInfo?.e ?? 0);
  const craftCity = r.craftCity ?? defaults.craftCity;
  const sellCity = r.sellCity ?? craftCity;
  const saleMethod = sellCity === "Black Market" ? "instant" : (r.sale ?? "order");

  return {
    submitted: Boolean(r.item),
    error:
      r.item && !option
        ? "That item is not available in the calculator. It may have no recipe in the game data."
        : numericProblem(input, commonNumericRules(MAX_CRAFTING_QUANTITY)),
    params: {
      server: r.server ?? defaults.server,
      item: option?.b ?? "",
      tier,
      enchant,
      quality: option?.q ? (r.quality ?? 1) : 1,
      quantity: r.qty ?? 1,
      craftCity,
      sellCity,
      stationFee: r.fee ?? defaults.stationFee,
      focus: r.focus ? r.focus === "1" : true,
      availableFocus: r.fp ?? defaults.availableFocus,
      customBonus: r.bonus ?? 0,
      saleMethod,
      materialBasis: r.basis ?? "sell",
      pricingMode: r.pm ?? null,
      salesTax: r.tax ?? null,
      setupFee: r.setup ?? null,
    },
  };
}
