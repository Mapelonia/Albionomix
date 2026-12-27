import { z } from "zod";
import { LIMITS, SERVER_VALUES } from "@/config/albion";
import { MARKET_LOCATIONS } from "@/config/market";
import { familyName, getFamily } from "@/lib/albion/items";
import { animals, feedItems, getMeatRecipe, LINE_LABELS } from "@/lib/animals/data";
import { ANIMAL_ACTIVITIES, MAX_ANIMALS, MAX_CYCLES, type AnimalActivity, type AnimalDefaults, type AnimalFormOptions, type AnimalParams } from "@/lib/animals/types";
import { blank, first, int, num, numericProblem, percentField, pricingModeField } from "@/lib/calculators/common";
export * from "@/lib/animals/types";
/** Animals have no Black Market, so only the cities are offered. */
export const ANIMAL_CITIES: string[] = MARKET_LOCATIONS.filter((c) => c !== "Black Market");
const MOUNT_LINES = new Set(["horse", "ox"]);
const nameOf = (id: string) => {
  const m = /^T(\d)_(.+)$/.exec(id);
  const f = m ? getFamily(m[2]) : undefined;
  return f && m ? familyName(f, Number(m[1])) : id;
};
export const DEFAULT_FEED = "T1_CARROT";
let cache: AnimalFormOptions | undefined;
export function animalFormOptions(): AnimalFormOptions {
  if (cache) return cache;
  const lines = [...new Set(animals.map((a) => a.line))].map((line) => {
    const list = animals.filter((a) => a.line === line).sort((a, b) => a.tier - b.tier);
    return {
      line,
      label: LINE_LABELS[line] ?? line,
      activity: (MOUNT_LINES.has(line) ? "mounts" : "livestock") as "mounts" | "livestock",
      tiers: list.map((a) => ({ t: a.tier, name: nameOf(a.grown) })),
      products: Boolean(list[0].produce),
    };
  });
  const butchering = lines
    .map((l) => ({ meat: getMeatRecipe(l.line), l }))
    .filter((x) => x.meat)
    .map(({ meat, l }) => ({ line: l.line, label: l.label, tier: meat!.tier, animalName: nameOf(meat!.animal) }))
    .sort((a, b) => a.tier - b.tier);
  cache = {
    lines,
    butchering,
    feed: feedItems.map((f) => ({ id: f.id, name: nameOf(f.id) })),
    cities: ANIMAL_CITIES,
  };
  return cache;
}
const text = z.preprocess((v) => (typeof v === "string" ? v : undefined), z.string().max(64).optional());
const raw = z.object({
  server: z.enum(SERVER_VALUES).optional().catch(undefined),
  act: z.enum(ANIMAL_ACTIVITIES.map((a) => a.key) as [string, ...string[]]).optional().catch(undefined),
  animal: text,
  tier: int(1, 8),
  qty: int(1, MAX_ANIMALS),
  loc: z.preprocess(blank, z.enum(ANIMAL_CITIES as [string, ...string[]]).optional().catch(undefined)),
  sellCity: z.preprocess(blank, z.enum(ANIMAL_CITIES as [string, ...string[]]).optional().catch(undefined)),
  feed: text,
  cycles: int(1, MAX_CYCLES),
  focus: z.enum(["0", "1"]).optional().catch(undefined),
  fp: int(0, LIMITS.focusMax),
  fee: int(0, LIMITS.stationFeeMax),
  off: z.enum(["0", "1"]).optional().catch(undefined),
  yb: z.enum(["0", "1"]).optional().catch(undefined),
  bonus: num(0, 500),
  sale: z.enum(["order", "instant"]).optional().catch(undefined),
  basis: z.enum(["sell", "buy"]).optional().catch(undefined),
  pm: pricingModeField,
  tax: percentField,
  setup: percentField,
});
export const animalNumericRules = [
  { key: "qty", label: "Number of animals", min: 1, max: MAX_ANIMALS, integer: true },
  { key: "cycles", label: "Production cycles", min: 1, max: MAX_CYCLES, integer: true },
  { key: "fee", label: "Station fee", min: 0, max: LIMITS.stationFeeMax, integer: true },
  { key: "fp", label: "Available Focus Points", min: 0, max: LIMITS.focusMax, integer: true },
  { key: "bonus", label: "Extra production bonus", min: 0, max: 500 },
  { key: "tax", label: "Sales tax", min: 0, max: LIMITS.percentMax },
  { key: "setup", label: "Setup fee", min: 0, max: LIMITS.percentMax },
];
/** True when the line and tier exist for the activity. */
export function isAnimalChoice(activity: string, line: string, tier: number): boolean {
  const a = animals.find((x) => x.line === line && x.tier === tier);
  if (activity === "butchering") return getMeatRecipe(line)?.tier === tier;
  if (!a) return false;
  if (activity === "mounts") return MOUNT_LINES.has(line);
  if (activity === "livestock") return !MOUNT_LINES.has(line);
  if (activity === "products") return Boolean(a.produce);
  return false;
}
/**
 * Reads the form from the page address. Anything invalid falls back to a default, so a hand-edited
 * address cannot break the page. `submitted` is true when an animal was chosen.
 */
export function parseAnimalParams(
  input: Record<string, unknown>,
  defaults: AnimalDefaults,
): { params: AnimalParams; submitted: boolean; error: string | null } {
  const r = raw.parse(Object.fromEntries(Object.keys(raw.shape).map((k) => [k, first(input, k)])));
  const activity = (r.act ?? "mounts") as AnimalActivity;
  const lineList = animalFormOptions().lines;
  const line = r.animal && lineList.some((l) => l.line === r.animal) ? r.animal : "";
  const info = lineList.find((l) => l.line === line);
  let tier = r.tier ?? 0;
  if (activity === "butchering") tier = getMeatRecipe(line)?.tier ?? 0;
  else if (info && !info.tiers.some((t) => t.t === tier)) tier = info.tiers[0].t;
  const valid = Boolean(line) && isAnimalChoice(activity, line, tier);
  const feed = r.feed && feedItems.some((f) => f.id === r.feed) ? r.feed : DEFAULT_FEED;
  const location = r.loc ?? (ANIMAL_CITIES.includes(defaults.location) ? defaults.location : ANIMAL_CITIES[0]);
  const sellCity = r.sellCity ?? location;
  return {
    submitted: Boolean(r.animal),
    error:
      r.animal && !valid
        ? "That animal is not available for this activity."
        : numericProblem(input, animalNumericRules),
    params: {
      server: r.server ?? defaults.server,
      activity,
      line: valid ? line : "",
      tier: valid ? tier : 0,
      quantity: r.qty ?? 1,
      location,
      sellCity,
      feed,
      cycles: r.cycles ?? 1,
      focus: r.focus ? r.focus === "1" : true,
      availableFocus: r.fp ?? defaults.availableFocus,
      stationFee: r.fee ?? defaults.stationFee,
      includeOffspring: r.off !== "0",
      applyYieldBonus: r.yb === "1",
      customBonus: r.bonus ?? 0,
      saleMethod: r.sale ?? "order",
      materialBasis: r.basis ?? "sell",
      pricingMode: r.pm ?? null,
      salesTax: r.tax ?? null,
      setupFee: r.setup ?? null,
    },
  };
}
