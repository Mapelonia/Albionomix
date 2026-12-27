import { describe, expect, it } from "vitest";
import { getFamily } from "@/lib/albion/items";
import { EQUIPMENT_TREE, categorize, isWithin, nodeById, pathTo, sampleBase, type CategoryNode } from "@/lib/crafting/equipment-tree";
import { craftingItemOptions } from "@/lib/crafting/options";
import { optionName, resolveSelection } from "@/lib/crafting/selection";

const walk = (nodes: CategoryNode[]): CategoryNode[] => nodes.flatMap((n) => [n, ...walk(n.children ?? [])]);
const leaves = walk(EQUIPMENT_TREE).filter((n) => !n.children);

describe("equipment tree", () => {
  it("has the requested hierarchy", () => {
    const labels = (id: string) => nodeById(id)?.children?.map((c) => c.label);
    expect(EQUIPMENT_TREE.map((n) => n.label)).toEqual(["Armor", "Weapons", "Food", "Potions", "Mounts", "Other Equipment"]);
    expect(labels("armor")).toEqual(["Cloth", "Leather", "Plate"]);
    expect(labels("armor/cloth")).toEqual(["Cowls", "Robes", "Sandals"]);
    expect(labels("armor/leather")).toEqual(["Hoods", "Jackets", "Shoes"]);
    expect(labels("armor/plate")).toEqual(["Helmets", "Armors", "Boots"]);
    expect(labels("weapons")).toEqual(["Melee Weapons", "Ranged Weapons", "Magic Weapons"]);
    expect(labels("other")).toEqual(["Off-Hands", "Bags and Capes", "Gathering Equipment", "Tools"]);
  });

  it("builds breadcrumbs paths", () => {
    expect(pathTo("armor/cloth/robes").map((n) => n.label)).toEqual(["Armor", "Cloth", "Robes"]);
    expect(pathTo("nope")).toEqual([]);
    expect(isWithin("armor/cloth/robes", "armor/cloth")).toBe(true);
    expect(isWithin("armor/clothing", "armor/cloth")).toBe(false);
  });

  it("uses real item ids for every category picture", () => {
    for (const n of walk(EQUIPMENT_TREE)) expect(getFamily(sampleBase(n.sample)), n.id).toBeDefined();
  });

  it("puts every calculator item in exactly one existing leaf", () => {
    const options = craftingItemOptions();
    expect(options.length).toBeGreaterThan(250);
    const ids = new Set(leaves.map((l) => l.id));
    const stray = options.filter((o) => !ids.has(o.cat)).map((o) => `${o.b} -> "${o.cat}"`);
    expect(stray).toEqual([]);
  });

  it("has no empty leaf category", () => {
    const used = new Set(craftingItemOptions().map((o) => o.cat));
    expect(leaves.filter((l) => !used.has(l.id)).map((l) => l.id)).toEqual([]);
  });

  it("classifies by game data subcategory", () => {
    expect(categorize("head", "cloth_helmet", "HEAD_CLOTH_SET1")).toBe("armor/cloth/cowls");
    expect(categorize("shoes", "plate_shoes", "SHOES_PLATE_SET1")).toBe("armor/plate/boots");
    expect(categorize("weapons", "bow", "2H_BOW")).toBe("weapons/ranged/bow");
    expect(categorize("gathering", "ore", "2H_TOOL_PICK")).toBe("other/tools");
    expect(categorize("gathering", "ore", "HEAD_GATHERER_ORE")).toBe("other/gathering");
    expect(categorize("mounts", "basemounts", "MOUNT_HORSE")).toBe("mounts");
    expect(categorize("consumables", "food", "MEAL_OMELETTE", "omelettes")).toBe("food/omelettes");
    expect(categorize("consumables", "potions", "POTION_HEAL", "heal")).toBe("potions/heal");
    expect(categorize("farming", "farmingproducts", "BREAD", "bread")).toBe("food/ingredients");
    expect(categorize("farming", "farmingproducts", "ALCOHOL", "alcohol")).toBe("potions/alcohol");
    expect(categorize("consumables", "food", "MEAL_GRILLEDFISH", "grilledfish")).toBeNull();
  });
});

describe("selection", () => {
  const sword = craftingItemOptions().find((o) => o.b === "MAIN_SWORD")!;
  it("keeps a supported tier and caps the enchantment", () => {
    expect(resolveSelection(sword, 5, 9, 3)).toMatchObject({ tier: 5, quality: 3 });
    expect(resolveSelection(sword, 5, 9, 3).enchant).toBeLessThanOrEqual(4);
  });
  it("falls back for an unsupported tier", () => {
    expect(resolveSelection(sword, 1, 0, 1).tier).toBeGreaterThanOrEqual(3);
  });
  it("names items by tier", () => {
    expect(optionName(sword, 4).length).toBeGreaterThan(0);
  });
});
