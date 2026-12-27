import { EQUIPMENT_TREE, type CategoryNode } from "@/lib/crafting/equipment-tree";
import { REFINING_GROUPS } from "./groups";
import type { SpecializationKind, UiNode } from "./types";

/**
 * Category trees of the Specialization Manager. Client-safe.
 *
 * Crafting reuses the equipment hierarchy of the calculators (Armor > Cloth > Robes) and adds
 * Consumables for the Alchemist and Chef lines, which are not equipment. Every crafting mastery
 * of the game data sits in exactly one leaf category, and its specializations follow it, because
 * the Destiny Board makes them its children. Refining is one level: Ore, Fiber, Hide, Wood, Stone.
 */
export const CRAFTING_SPEC_TREE: CategoryNode[] = [
  // Food, potions and mounts are in the calculator tree, but their masteries live under Consumables.
  ...EQUIPMENT_TREE.filter((n) => !["food", "potions", "mounts"].includes(n.id)),
  {
    id: "consumables",
    label: "Consumables",
    sample: "POTION_HEAL",
    children: [
      { id: "consumables/potions", label: "Potions", sample: "POTION_HEAL" },
      { id: "consumables/food", label: "Food", sample: "T3_MEAL_SOUP" },
    ],
  },
  { id: "animals", label: "Animal Breeding", sample: "T3_FARM_HORSE_BABY" },
];

const RESOURCE_SAMPLE: Record<string, string> = { ore: "ORE", fiber: "FIBER", hide: "HIDE", wood: "WOOD", stone: "ROCK" };

export const REFINING_SPEC_TREE: CategoryNode[] = REFINING_GROUPS.map((g) => ({
  id: g.key,
  label: g.label,
  sample: RESOURCE_SAMPLE[g.key],
}));

export const SPEC_TREES: Record<SpecializationKind, CategoryNode[]> = {
  crafting: CRAFTING_SPEC_TREE,
  refining: REFINING_SPEC_TREE,
};

export const SPEC_ROOT_LABEL: Record<SpecializationKind, string> = { crafting: "Crafting", refining: "Refining" };

/** Leaf category of each crafting mastery (a Destiny Board category node, for example CRAFT_SWORDS). */
export const MASTERY_CATEGORY: Record<string, string> = {
  CRAFT_CLOTH_HEADS: "armor/cloth/cowls",
  CRAFT_CLOTH_ARMORS: "armor/cloth/robes",
  CRAFT_CLOTH_SHOES: "armor/cloth/sandals",
  CRAFT_LEATHER_HEADS: "armor/leather/hoods",
  CRAFT_LEATHER_ARMORS: "armor/leather/jackets",
  CRAFT_LEATHER_SHOES: "armor/leather/shoes",
  CRAFT_PLATE_HEADS: "armor/plate/helmets",
  CRAFT_PLATE_ARMORS: "armor/plate/armors",
  CRAFT_PLATE_SHOES: "armor/plate/boots",

  CRAFT_SWORDS: "weapons/melee/sword",
  CRAFT_AXES: "weapons/melee/axe",
  CRAFT_DAGGERS: "weapons/melee/dagger",
  CRAFT_HAMMERS: "weapons/melee/hammer",
  CRAFT_MACES: "weapons/melee/mace",
  CRAFT_SPEARS: "weapons/melee/spear",
  CRAFT_QUARTERSTAFFS: "weapons/melee/quarterstaff",
  CRAFT_KNUCKLES: "weapons/melee/knuckles",
  CRAFT_BOWS: "weapons/ranged/bow",
  CRAFT_CROSSBOWS: "weapons/ranged/crossbow",
  CRAFT_FIRESTAFFS: "weapons/magic/firestaff",
  CRAFT_FROSTSTAFFS: "weapons/magic/froststaff",
  CRAFT_ARCANESTAFFS: "weapons/magic/arcanestaff",
  CRAFT_HOLYSTAFFS: "weapons/magic/holystaff",
  CRAFT_NATURESTAFFS: "weapons/magic/naturestaff",
  CRAFT_CURSEDSTAFFS: "weapons/magic/cursestaff",
  CRAFT_SHAPESHIFTER: "weapons/magic/shapeshifterstaff",

  CRAFT_BOOKS: "other/offhands",
  CRAFT_SHIELDS: "other/offhands",
  CRAFT_TORCHES: "other/offhands",
  CRAFT_BAG: "other/bags-capes",
  CRAFT_CAPE: "other/bags-capes",
  CRAFT_TOOL_AXE: "other/gathering",
  CRAFT_TOOL_FISHINGROD: "other/gathering",
  CRAFT_TOOL_HAMMER: "other/gathering",
  CRAFT_TOOL_KNIFE: "other/gathering",
  CRAFT_TOOL_PICK: "other/gathering",
  CRAFT_TOOL_SICKLE: "other/gathering",
  CRAFT_TOOL_TRACKING: "other/tools",
  CRAFT_TOOL_SIEGEHAMMER: "other/tools",

  FARM_ALCHEMIST: "consumables/potions",
  FARM_COOK: "consumables/food",
  FARM_ANIMALS: "animals",
};

/** Leaf category of a node, or null when it is not in the tree. */
export function leafOfNode(kind: SpecializationKind, node: Pick<UiNode, "id" | "role" | "parentId" | "group">): string | null {
  if (kind === "refining") return node.group;
  return MASTERY_CATEGORY[node.role === "mastery" ? node.id : (node.parentId ?? "")] ?? null;
}

/** Item id for a node's picture. Refining nodes show their own tier of the refined resource. */
export function nodeImageId(node: Pick<UiNode, "iconItem" | "tier">): string | null {
  if (!node.iconItem) return null;
  if (node.tier === null) return node.iconItem;
  return node.iconItem.replace(/^T\d+_/, `T${node.tier}_`);
}
