import type { AlbionServer } from "@/config/albion";
import type { AccountOverrides } from "@/lib/calculators/common";
/* Light types and constants shared with client components. Keep animal data out of this file. */
export const ANIMAL_ACTIVITIES = [
  {
    key: "mounts",
    label: "Mount Breeding",
    description: "Raise horses and oxen from young animals to adults and sell them.",
    sample: "T4_FARM_HORSE_GROWN",
  },
  {
    key: "livestock",
    label: "Livestock Raising",
    description: "Raise chickens, goats, geese, sheep, pigs and cows from young animals to adults.",
    sample: "T5_FARM_GOOSE_GROWN",
  },
  {
    key: "products",
    label: "Animal Products",
    description: "Adult animals make eggs and milk every production cycle.",
    sample: "T4_MILK",
  },
  {
    key: "butchering",
    label: "Butchering",
    description: "Turn grown animals into meat. Uses Focus.",
    sample: "T5_MEAT",
  },
] as const;
export type AnimalActivity = (typeof ANIMAL_ACTIVITIES)[number]["key"];
export const MAX_ANIMALS = 10_000;
export const MAX_CYCLES = 100;
export type AnimalParams = {
  server: AlbionServer;
  activity: AnimalActivity;
  /** Animal line such as "horse" or "goose". Meat uses the line of the animal that is butchered. */
  line: string;
  tier: number;
  quantity: number;
  /** City where feed and animals are bought, and where the animals are kept. */
  location: string;
  sellCity: string;
  feed: string;
  cycles: number;
  focus: boolean;
  availableFocus: number;
  stationFee: number;
  includeOffspring: boolean;
  applyYieldBonus: boolean;
  customBonus: number;
  saleMethod: "order" | "instant";
  materialBasis: "sell" | "buy";
} & AccountOverrides;
export type AnimalDefaults = {
  server: AlbionServer;
  location: string;
  stationFee: number;
  availableFocus: number;
};
/** What the form needs to offer choices. Names are resolved on the server. */
export type AnimalFormOptions = {
  lines: { line: string; label: string; activity: "mounts" | "livestock"; tiers: { t: number; name: string }[]; products: boolean }[];
  butchering: { line: string; label: string; tier: number; animalName: string }[];
  feed: { id: string; name: string }[];
  cities: string[];
};
