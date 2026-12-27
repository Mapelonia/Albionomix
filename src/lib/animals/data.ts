import production from "@/data/albion-production.json";
import type { FocusNodeBonus } from "@/lib/albion/recipes";
/**
 * Animal data from the Albion Online data dumps (see scripts/generate-production.mjs): growth times,
 * what a baby eats, what an adult produces, feed items and meat recipes. Server and test code only,
 * so none of it reaches the browser. Components get small serializable options instead.
 */
export type Animal = {
  line: string;
  tier: number;
  baby: string;
  grown: string;
  growSeconds: number;
  /** Nutrition a baby eats on its way to adulthood (grow time divided by seconds per nutrition). */
  growNutrition: number;
  offspring: { chance: number; amount: number };
  babyFood: { max: number; secondsPer: number; category: string };
  /** What an adult eats per production cycle: its full stomach. */
  grownFood?: { max: number; secondsPer: number; category: string };
  produce?: { item: string; min: number; max: number; chance: number; cycleSeconds: number };
  activeFarm?: { focus: number; cycles: number; cycleSeconds: number; bonus: number };
  /** Item value of the adult, when the game data has one. */
  value?: number;
};
export type FeedItem = { id: string; nutrition: number; value?: number };
export type MeatRecipe = {
  animal: string;
  line: string;
  count: number;
  out: number;
  f: number;
  productReturn: boolean;
  fx: FocusNodeBonus[];
  value?: number;
};
type ProductionData = {
  animals: Animal[];
  feed: FeedItem[];
  meat: Record<string, MeatRecipe>;
  meatBonus: Record<string, Record<string, number>>;
  yieldBonus: Record<string, Record<string, number>>;
};
const data = production as unknown as ProductionData;
export const animals = data.animals;
export const feedItems = data.feed;
export const meatRecipes = data.meat;
export const LINE_LABELS: Record<string, string> = {
  horse: "Horse",
  ox: "Ox",
  chicken: "Chicken",
  goat: "Goat",
  goose: "Goose",
  sheep: "Sheep",
  pig: "Pig",
  cow: "Cow",
};
export function animalsOfLine(line: string): Animal[] {
  return animals.filter((a) => a.line === line).sort((a, b) => a.tier - b.tier);
}
export function getAnimal(line: string, tier: number): Animal | undefined {
  return animals.find((a) => a.line === line && a.tier === tier);
}
export function getFeed(id: string): FeedItem | undefined {
  return feedItems.find((f) => f.id === id);
}
/** The meat recipe of an animal line, with the meat item id. */
export function getMeatRecipe(line: string): (MeatRecipe & { id: string; tier: number }) | undefined {
  const entry = Object.entries(data.meat).find(([, m]) => m.line === line);
  return entry ? { ...entry[1], id: entry[0], tier: Number(entry[0].match(/^T(\d)/)?.[1]) } : undefined;
}
/** City yield bonus the game data lists for a grown animal (0.1 = 10%), or 0 when it lists none. */
export function cityYieldBonus(city: string, grownId: string): number {
  return data.yieldBonus[city]?.[grownId] ?? 0;
}
/** Butchering city bonus in percentage points for an animal line, for example "pig" in Thetford. */
export function butcherCityBonus(city: string, line: string): number {
  return Math.round((data.meatBonus[city]?.[`meat_${line}`] ?? 0) * 10000) / 100;
}
