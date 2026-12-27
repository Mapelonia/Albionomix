export type SpecializationKind = "crafting" | "refining";

export type CraftingGroup =
  | "weapons"
  | "armor"
  | "offhand"
  | "bags"
  | "capes"
  | "gathering"
  | "tools"
  | "other"
  | "animals";

export type RefiningGroup = "ore" | "fiber" | "hide" | "wood" | "stone";

export type SpecializationGroup = CraftingGroup | RefiningGroup;

/** A bonus to Focus cost efficiency, as stored in the game data (not yet converted to Focus). */
export type FocusBonus = {
  /** Raw game-data value granted per level of the node. */
  perLevel: number;
  /** The bonus applies to items of tiers minTier..maxTier. */
  minTier: number;
  maxTier: number;
  /**
   * self   the node's own items (for a mastery node: all items of its category)
   * group  other items of the same category (specialization nodes)
   * other  items outside the mastery's own list; see `patterns`
   */
  appliesTo: "self" | "group" | "other";
  patterns?: string[];
};

export type UnlockTier = { level: number; tier: number };

/**
 * A Destiny Board node from the game data.
 * - crafting mastery: the category node (for example CRAFT_SWORDS), parent of its specializations
 * - crafting specialization: one item line (for example CRAFT_SWORDS_SWORD)
 * - refining: one node per resource and tier (for example CRAFT_REFINE_ORE_T5)
 */
export type SpecializationNode = {
  /** Game id, stable across patches. */
  id: string;
  kind: SpecializationKind;
  role: "mastery" | "specialization";
  group: SpecializationGroup;
  parentId: string | null;
  name: string;
  /** In-game node title, for example "Sword Crafting Specialist". */
  title: string | null;
  /** Item id used for the icon, verified to exist in the item data. */
  iconItem: string | null;
  /** Refining tier (4 to 8). Null for crafting nodes. */
  tier: number | null;
  /** Highest level the node can reach. Read per node; never assume 100. */
  maxLevel: number;
  /** Item tiers unlocked at given levels (mastery and refining nodes). */
  unlocks: UnlockTier[];
  focus: FocusBonus[];
};

/** Minimal node shape sent to the browser. */
export type UiNode = Pick<
  SpecializationNode,
  "id" | "role" | "group" | "parentId" | "name" | "title" | "iconItem" | "tier" | "maxLevel" | "unlocks"
>;

/** Levels by node id. Missing ids mean level 0. */
export type SpecializationLevels = Readonly<Record<string, number>>;
