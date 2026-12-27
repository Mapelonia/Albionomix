import { z } from "zod";
import { LIMITS, SERVER_VALUES } from "@/config/albion";
import { MARKET_LOCATIONS } from "@/config/market";
import { refiningLines } from "@/lib/albion/refining";
import { ITEM_CATEGORY_VALUES } from "@/lib/optimizer/category";
import { AGE_OPTIONS, SORT_OPTIONS, type OptimizerFilters } from "@/lib/optimizer/types";
import { craftingCities } from "@/lib/albion/recipes";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const int = (min: number, max: number) => z.preprocess(blank, z.coerce.number().int().min(min).max(max).optional().catch(undefined));
const oneOf = <T extends string>(values: readonly T[]) => z.preprocess(blank, z.enum(values as [T, ...T[]]).optional().catch(undefined));

export const DEFAULT_MAX_CRAFTS = 1000;
export const MAX_CRAFTS_LIMIT = 100_000;

const itemGroups = [...ITEM_CATEGORY_VALUES];
const resources = refiningLines.map((l) => l.key as string);
const ageValues = AGE_OPTIONS.map((a) => (a.hours === null ? "any" : String(a.hours)));

const raw = z.object({
  server: z.enum(SERVER_VALUES).optional().catch(undefined),
  activity: oneOf(["all", "crafting", "refining"] as const),
  group: oneOf(itemGroups),
  resource: oneOf(resources),
  tier: int(3, 8),
  ench: int(0, 4),
  city: oneOf(["any", ...craftingCities] as const),
  sellCity: oneOf(MARKET_LOCATIONS),
  profit: oneOf(["profitable", "all"] as const),
  fp: int(1, LIMITS.focusMax),
  maxq: int(1, MAX_CRAFTS_LIMIT),
  age: oneOf(ageValues),
  sort: oneOf(SORT_OPTIONS.map((s) => s.key)),
  sale: oneOf(["order", "instant"] as const),
  basis: oneOf(["sell", "buy"] as const),
});

export type OptimizerDefaults = Pick<OptimizerFilters, "server" | "availableFocus">;

/** Reads the optimizer filters from the page address. Anything invalid falls back to a default. */
export function parseOptimizerFilters(input: Record<string, unknown>, defaults: OptimizerDefaults): OptimizerFilters {
  const first = (k: string) => (Array.isArray(input[k]) ? (input[k] as unknown[])[0] : input[k]);
  const r = raw.parse(Object.fromEntries(Object.keys(raw.shape).map((k) => [k, first(k)])));
  const age = r.age ?? "24";
  return {
    server: r.server ?? defaults.server,
    activity: r.activity ?? "all",
    itemGroup: r.group ?? "",
    resource: r.resource ?? "",
    tier: r.tier ?? null,
    enchant: r.ench ?? null,
    city: r.city ?? "",
    sellCity: r.sellCity ?? "",
    profitableOnly: (r.profit ?? "profitable") === "profitable",
    availableFocus: r.fp ?? Math.max(1, defaults.availableFocus),
    maxCrafts: r.maxq ?? DEFAULT_MAX_CRAFTS,
    maxAgeHours: age === "any" ? null : Number(age),
    sort: (r.sort as OptimizerFilters["sort"]) ?? "spf",
    saleMethod: r.sale ?? "order",
    materialBasis: r.basis ?? "sell",
  };
}

/** Query string for links that keep the current filters. */
export function optimizerQuery(f: OptimizerFilters): string {
  const p = new URLSearchParams();
  p.set("server", f.server);
  p.set("activity", f.activity);
  if (f.itemGroup) p.set("group", f.itemGroup);
  if (f.resource) p.set("resource", f.resource);
  if (f.tier !== null) p.set("tier", String(f.tier));
  if (f.enchant !== null) p.set("ench", String(f.enchant));
  if (f.city) p.set("city", f.city);
  if (f.sellCity) p.set("sellCity", f.sellCity);
  p.set("profit", f.profitableOnly ? "profitable" : "all");
  p.set("fp", String(f.availableFocus));
  p.set("maxq", String(f.maxCrafts));
  p.set("age", f.maxAgeHours === null ? "any" : String(f.maxAgeHours));
  p.set("sort", f.sort);
  p.set("sale", f.saleMethod);
  p.set("basis", f.materialBasis);
  return p.toString();
}
