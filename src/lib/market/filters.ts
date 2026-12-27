import { z } from "zod";
import { SERVER_VALUES, type AlbionServer } from "@/config/albion";
import { MARKET_LIMITS, MARKET_LOCATIONS } from "@/config/market";
import { buildItemId, isValidItemId, itemFamilies, parseItemId, searchFamilies, type ItemFamily } from "@/lib/albion/items";

/** Filters as they travel in the URL and in form posts. All values are optional and validated. */
export type MarketFilters = {
  server: AlbionServer;
  /** One market location, or null for all. */
  city: (typeof MARKET_LOCATIONS)[number] | null;
  /** Item search text, or an exact item id such as T4_BAG@1. */
  q: string;
  tier: number | null;
  enchant: number | null;
  quality: number | null;
};

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optionalInt = (min: number, max: number) =>
  z.preprocess(blankToUndefined, z.coerce.number().int().min(min).max(max).optional().catch(undefined));

const schema = z.object({
  server: z.enum(SERVER_VALUES).optional().catch(undefined),
  city: z.preprocess(blankToUndefined, z.enum(MARKET_LOCATIONS).optional().catch(undefined)),
  q: z.preprocess((v) => (typeof v === "string" ? v : ""), z.string().trim().max(60)).catch(""),
  tier: optionalInt(1, 8),
  enchant: optionalInt(0, 4),
  quality: optionalInt(1, 5),
});

/** Never throws: anything invalid falls back to "no filter". */
export function parseMarketFilters(
  input: Record<string, unknown>,
  defaultServer: AlbionServer,
): MarketFilters {
  const first = (k: string) => (Array.isArray(input[k]) ? (input[k] as unknown[])[0] : input[k]);
  const parsed = schema.parse({
    server: first("server"),
    city: first("city"),
    q: first("q"),
    tier: first("tier"),
    enchant: first("enchant"),
    quality: first("quality"),
  });
  return {
    server: parsed.server ?? defaultServer,
    city: parsed.city ?? null,
    q: parsed.q,
    tier: parsed.tier ?? null,
    enchant: parsed.enchant ?? null,
    quality: parsed.quality ?? null,
  };
}

export function filtersToSearchParams(f: MarketFilters, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams();
  p.set("server", f.server);
  if (f.city) p.set("city", f.city);
  if (f.q) p.set("q", f.q);
  if (f.tier !== null) p.set("tier", String(f.tier));
  if (f.enchant !== null) p.set("enchant", String(f.enchant));
  if (f.quality !== null) p.set("quality", String(f.quality));
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return p.toString();
}

export type ItemSelection = {
  /** Item ids matched by the search, tier and enchantment filters. */
  itemIds: string[];
  families: ItemFamily[];
  /** Families that matched before the cap. */
  totalFamilies: number;
  /** True when the match was cut at a cap. */
  truncated: boolean;
};

function enchantsFor(f: ItemFamily, tier: number, enchant: number | null): number[] {
  // Enchanted versions exist from tier 4 upward.
  const max = tier >= 4 ? f.e : 0;
  if (enchant !== null) return enchant <= max ? [enchant] : [];
  return Array.from({ length: max + 1 }, (_, i) => i);
}

/** Turns the item search and the tier / enchantment filters into concrete market item ids. */
export function selectItems(f: Pick<MarketFilters, "q" | "tier" | "enchant">): ItemSelection {
  const query = f.q.trim();
  if (!query) return { itemIds: [], families: [], totalFamilies: 0, truncated: false };

  // An exact item id bypasses the catalog.
  const exact = query.toUpperCase();
  if (isValidItemId(exact)) {
    const p = parseItemId(exact)!;
    const fam = itemFamilies.find((x) => x.b === p.base);
    return { itemIds: [exact], families: fam ? [fam] : [], totalFamilies: fam ? 1 : 0, truncated: false };
  }

  const { families, total } = searchFamilies(query, MARKET_LIMITS.maxFamilies);
  const ids: string[] = [];
  for (const fam of families) {
    const tiers = f.tier !== null ? fam.t.filter((t) => t === f.tier) : fam.t;
    for (const tier of tiers) for (const e of enchantsFor(fam, tier, f.enchant)) ids.push(buildItemId(fam, tier, e));
  }
  const truncated = total > families.length || ids.length > MARKET_LIMITS.maxSelectedItems;
  return {
    itemIds: ids.slice(0, MARKET_LIMITS.maxSelectedItems),
    families,
    totalFamilies: total,
    truncated,
  };
}
