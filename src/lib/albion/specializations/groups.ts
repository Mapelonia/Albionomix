import type { CraftingGroup, RefiningGroup } from "./types";

/** UI groups. Which nodes belong to each group is decided in scripts/generate-specializations.mjs. */
export const CRAFTING_GROUPS: readonly { key: CraftingGroup; label: string }[] = [
  { key: "weapons", label: "Weapons" },
  { key: "armor", label: "Armor" },
  { key: "offhand", label: "Off-hand equipment" },
  { key: "bags", label: "Bags" },
  { key: "capes", label: "Capes" },
  { key: "gathering", label: "Gathering equipment" },
  { key: "tools", label: "Tools" },
  { key: "other", label: "Other craftable items" },
  { key: "animals", label: "Animal breeding" },
];

export const REFINING_GROUPS: readonly { key: RefiningGroup; label: string; product: string }[] = [
  { key: "ore", label: "Ore", product: "Metal Bar" },
  { key: "fiber", label: "Fiber", product: "Cloth" },
  { key: "hide", label: "Hide", product: "Leather" },
  { key: "wood", label: "Wood", product: "Planks" },
  { key: "stone", label: "Stone", product: "Stone Block" },
];
