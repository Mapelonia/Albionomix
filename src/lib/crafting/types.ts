import type { AlbionServer } from "@/config/albion";
import type { AccountOverrides } from "@/lib/calculators/common";

/* Light types and constants shared with client components. Keep recipe data out of this file. */

export const CRAFTING_GROUPS = [
  { key: "weapons", label: "Weapons" },
  { key: "armor", label: "Armor" },
  { key: "offhand", label: "Off-hand equipment" },
  { key: "bags", label: "Bags" },
  { key: "capes", label: "Capes" },
  { key: "gathering", label: "Gathering equipment and tools" },
  { key: "food", label: "Food" },
  { key: "potions", label: "Potions" },
  { key: "mounts", label: "Mounts" },
] as const;

export type CraftingGroupKey = (typeof CRAFTING_GROUPS)[number]["key"];

export type ItemOption = {
  /** Item id without tier and enchantment, for example MAIN_SWORD. */
  b: string;
  name: string;
  group: CraftingGroupKey;
  /** Supported tiers with the highest enchantment each has a recipe for. */
  tiers: { t: number; e: number }[];
  /** Can be crafted above Normal quality. */
  q: boolean;
  /** Leaf category in the equipment tree, for example "armor/cloth/robes" (see equipment-tree.ts). */
  cat: string;
  /** Names by tier, only for items whose name changes with the tier. */
  tn?: Record<number, string>;
};

export type CraftingParams = {
  server: AlbionServer;
  item: string;
  tier: number;
  enchant: number;
  quality: number;
  quantity: number;
  craftCity: string;
  sellCity: string;
  stationFee: number;
  focus: boolean;
  availableFocus: number;
  customBonus: number;
  saleMethod: "order" | "instant";
  materialBasis: "sell" | "buy";
} & AccountOverrides;

export type CraftingDefaults = {
  server: AlbionServer;
  craftCity: string;
  stationFee: number;
  availableFocus: number;
};
