import { z } from "zod";
import { MAX_REFINING_QUANTITY, blank, commonNumericRules, first, int, num, numericProblem, percentField, pricingModeField } from "@/lib/calculators/common";
import { FREE_CRAFTING_MAX_TIER } from "@/lib/crafting/calculate";
import { LIMITS, SERVER_VALUES } from "@/config/albion";
import { MARKET_LOCATIONS } from "@/config/market";
import { getRefiningRecipe, refiningCities, refiningLines } from "@/lib/albion/refining";
import type { RefiningDefaults, RefiningOption, RefiningParams } from "@/lib/refining/types";

export { MAX_REFINING_QUANTITY };
export type { RefiningDefaults, RefiningOption, RefiningParams };

/** Lowest tier offered, as in the crafting calculator (free crafting ends at tier 2 in the game data). */
export const MIN_REFINING_TIER = FREE_CRAFTING_MAX_TIER + 1;

let cache: RefiningOption[] | undefined;

/** Resource lines with the tiers and enchantments that have a recipe in the game data. */
export function refiningOptions(): RefiningOption[] {
  if (cache) return cache;
  cache = refiningLines.map((line) => {
    const tiers: { t: number; e: number }[] = [];
    for (let t = MIN_REFINING_TIER; t <= 8; t++) {
      const r = getRefiningRecipe(line, t);
      if (r) tiers.push({ t, e: r.f.length - 1 });
    }
    return { key: line.key, label: line.label, product: line.product, raw: line.raw, tiers };
  });
  return cache;
}

const text = z.preprocess((v) => (typeof v === "string" ? v : undefined), z.string().max(32).optional());

const raw = z.object({
  server: z.enum(SERVER_VALUES).optional().catch(undefined),
  line: text,
  tier: int(1, 8),
  ench: int(0, 4),
  qty: int(1, MAX_REFINING_QUANTITY),
  refineCity: z.preprocess(blank, z.enum(refiningCities as [string, ...string[]]).optional().catch(undefined)),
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
 * Reads the refining form from the page address. Anything invalid falls back to a default, so a
 * hand-edited URL can never break the page. `submitted` is true when a resource was chosen.
 */
export function parseRefiningParams(
  input: Record<string, unknown>,
  defaults: RefiningDefaults,
): { params: RefiningParams; submitted: boolean; error: string | null } {
  const r = raw.parse(Object.fromEntries(Object.keys(raw.shape).map((k) => [k, first(input, k)])));

  const option = r.line ? refiningOptions().find((o) => o.key === r.line) : undefined;
  const tierInfo = option?.tiers.find((t) => t.t === r.tier) ?? option?.tiers.find((t) => t.t >= 4) ?? option?.tiers[0];
  const tier = tierInfo?.t ?? 4;
  const enchant = Math.min(r.ench ?? 0, tierInfo?.e ?? 0);
  const refineCity = r.refineCity ?? defaults.refineCity;
  const sellCity = r.sellCity ?? refineCity;

  return {
    submitted: Boolean(r.line),
    error: r.line && !option ? "That resource is not available in the calculator." : numericProblem(input, commonNumericRules(MAX_REFINING_QUANTITY)),
    params: {
      server: r.server ?? defaults.server,
      line: option?.key ?? "",
      tier,
      enchant,
      quantity: r.qty ?? 1,
      refineCity,
      sellCity,
      stationFee: r.fee ?? defaults.stationFee,
      focus: r.focus ? r.focus === "1" : true,
      availableFocus: r.fp ?? defaults.availableFocus,
      customBonus: r.bonus ?? 0,
      saleMethod: sellCity === "Black Market" ? "instant" : (r.sale ?? "order"),
      materialBasis: r.basis ?? "sell",
      pricingMode: r.pm ?? null,
      salesTax: r.tax ?? null,
      setupFee: r.setup ?? null,
    },
  };
}
