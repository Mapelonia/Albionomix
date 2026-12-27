/**
 * Category tree of the equipment browser. Client-safe: only labels, ids and sample items, no recipes.
 *
 * Armor material and slot come straight from the game data (shop subcategory, for example
 * "cloth_helmet" = Cowls). The game data has no Melee / Ranged / Magic grouping, so that level is a
 * fixed mapping from weapon type, listed in WEAPON_CLASS below. Gathering gear and tools are told
 * apart by item id (tools start with 2H_TOOL_).
 */
export type CategoryNode = {
  /** Path-like id, for example "armor/cloth/robes". Leaves hold items. */
  id: string;
  label: string;
  /** Item family shown as the category picture, drawn at tier 4. */
  sample: string;
  children?: CategoryNode[];
};

export const ROOT_LABEL = "Equipment";

const armorSet = (id: string, label: string, mat: string, names: [string, string, string]): CategoryNode => ({
  id: `armor/${id}`,
  label,
  sample: `ARMOR_${mat}_SET1`,
  children: [
    { id: `armor/${id}/${names[0].toLowerCase()}`, label: names[0], sample: `HEAD_${mat}_SET1` },
    { id: `armor/${id}/${names[1].toLowerCase()}`, label: names[1], sample: `ARMOR_${mat}_SET1` },
    { id: `armor/${id}/${names[2].toLowerCase()}`, label: names[2], sample: `SHOES_${mat}_SET1` },
  ],
});

const weapon = (cls: string, id: string, label: string, sample: string): CategoryNode => ({
  id: `weapons/${cls}/${id}`,
  label,
  sample,
});

export const EQUIPMENT_TREE: CategoryNode[] = [
  {
    id: "armor",
    label: "Armor",
    sample: "ARMOR_PLATE_SET1",
    children: [
      armorSet("cloth", "Cloth", "CLOTH", ["Cowls", "Robes", "Sandals"]),
      armorSet("leather", "Leather", "LEATHER", ["Hoods", "Jackets", "Shoes"]),
      armorSet("plate", "Plate", "PLATE", ["Helmets", "Armors", "Boots"]),
    ],
  },
  {
    id: "weapons",
    label: "Weapons",
    sample: "MAIN_SWORD",
    children: [
      {
        id: "weapons/melee",
        label: "Melee Weapons",
        sample: "MAIN_SWORD",
        children: [
          weapon("melee", "sword", "Swords", "MAIN_SWORD"),
          weapon("melee", "axe", "Axes", "MAIN_AXE"),
          weapon("melee", "dagger", "Daggers", "MAIN_DAGGER"),
          weapon("melee", "hammer", "Hammers", "MAIN_HAMMER"),
          weapon("melee", "mace", "Maces", "MAIN_MACE"),
          weapon("melee", "spear", "Spears", "MAIN_SPEAR"),
          weapon("melee", "quarterstaff", "Quarterstaffs", "2H_QUARTERSTAFF"),
          weapon("melee", "knuckles", "War Gloves", "2H_KNUCKLES_SET1"),
        ],
      },
      {
        id: "weapons/ranged",
        label: "Ranged Weapons",
        sample: "2H_BOW",
        children: [weapon("ranged", "bow", "Bows", "2H_BOW"), weapon("ranged", "crossbow", "Crossbows", "2H_CROSSBOW")],
      },
      {
        id: "weapons/magic",
        label: "Magic Weapons",
        sample: "MAIN_FIRESTAFF",
        children: [
          weapon("magic", "firestaff", "Fire Staffs", "MAIN_FIRESTAFF"),
          weapon("magic", "froststaff", "Frost Staffs", "MAIN_FROSTSTAFF"),
          weapon("magic", "arcanestaff", "Arcane Staffs", "MAIN_ARCANESTAFF"),
          weapon("magic", "holystaff", "Holy Staffs", "MAIN_HOLYSTAFF"),
          weapon("magic", "naturestaff", "Nature Staffs", "MAIN_NATURESTAFF"),
          weapon("magic", "cursestaff", "Cursed Staffs", "MAIN_CURSEDSTAFF"),
          weapon("magic", "shapeshifterstaff", "Shapeshifter Staffs", "2H_SHAPESHIFTER_SET1"),
        ],
      },
    ],
  },
  {
    id: "other",
    label: "Other Equipment",
    sample: "OFF_SHIELD",
    children: [
      { id: "other/offhands", label: "Off-Hands", sample: "OFF_SHIELD" },
      { id: "other/bags-capes", label: "Bags and Capes", sample: "BAG" },
      { id: "other/gathering", label: "Gathering Equipment", sample: "ARMOR_GATHERER_ORE" },
      { id: "other/tools", label: "Tools", sample: "2H_TOOL_PICK" },
    ],
  },
];

const WEAPON_CLASS: Record<string, "melee" | "ranged" | "magic"> = {
  sword: "melee",
  axe: "melee",
  dagger: "melee",
  hammer: "melee",
  mace: "melee",
  spear: "melee",
  quarterstaff: "melee",
  knuckles: "melee",
  bow: "ranged",
  crossbow: "ranged",
  firestaff: "magic",
  froststaff: "magic",
  arcanestaff: "magic",
  holystaff: "magic",
  naturestaff: "magic",
  cursestaff: "magic",
  shapeshifterstaff: "magic",
};

const ARMOR_SLOT: Record<string, Record<string, string>> = {
  head: { cloth_helmet: "cowls", leather_helmet: "hoods", plate_helmet: "helmets" },
  armors: { cloth_armor: "robes", leather_armor: "jackets", plate_armor: "armors" },
  shoes: { cloth_shoes: "sandals", leather_shoes: "shoes", plate_shoes: "boots" },
};

/**
 * Leaf category of an item family, from its game data shop category (`c`), subcategory (`s`) and
 * base id. Null when the item fits nowhere in the tree.
 */
export function categorize(c: string, s: string | null, base: string): string | null {
  const sub = s ?? "";
  if (ARMOR_SLOT[c]) {
    const slot = ARMOR_SLOT[c][sub];
    return slot ? `armor/${sub.split("_")[0]}/${slot}` : null;
  }
  if (c === "weapons") {
    const cls = WEAPON_CLASS[sub];
    return cls ? `weapons/${cls}/${sub}` : null;
  }
  if (c === "offhands") return "other/offhands";
  if (c === "bags" || c === "capes") return "other/bags-capes";
  if (c === "gathering") return base.startsWith("2H_TOOL_") || base === "FISHINGBAIT" ? "other/tools" : "other/gathering";
  return null;
}

/** Nodes from the first level down to `id`. Empty for the root or an unknown id. */
export function pathTo(id: string, nodes: CategoryNode[] = EQUIPMENT_TREE): CategoryNode[] {
  for (const n of nodes) {
    if (n.id === id) return [n];
    if (n.children) {
      const inner = pathTo(id, n.children);
      if (inner.length) return [n, ...inner];
    }
  }
  return [];
}

export function nodeById(id: string): CategoryNode | undefined {
  return pathTo(id).at(-1);
}

/** True when `leaf` is the category `id` or lies below it. */
export const isWithin = (leaf: string, id: string) => leaf === id || leaf.startsWith(`${id}/`);
