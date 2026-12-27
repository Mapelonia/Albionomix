import { describe, expect, it } from "vitest";
import { craftingItemOptions } from "@/lib/crafting/options";
import { ITEM_CATEGORY_VALUES, matchesItemCategory } from "@/lib/optimizer/category";
import { parseOptimizerFilters } from "@/lib/optimizer/filters";

const options = craftingItemOptions();
const find = (b: string) => options.find((o) => o.b === b)!;
const defaults = { server: "europe", availableFocus: 10000 } as const;

describe("optimizer item category filter", () => {
  it("matches a whole category, a sub category and one item type", () => {
    const robe = find("ARMOR_CLOTH_SET3");
    expect(matchesItemCategory(robe, "armor")).toBe(true);
    expect(matchesItemCategory(robe, "armor/cloth")).toBe(true);
    expect(matchesItemCategory(robe, "armor/cloth/robes")).toBe(true);
    expect(matchesItemCategory(robe, "armor/cloth/cowls")).toBe(false);
    expect(matchesItemCategory(robe, "armor/leather")).toBe(false);
    expect(matchesItemCategory(robe, "weapons")).toBe(false);
  });

  it("does not mistake a longer name for a sub category", () => {
    expect(matchesItemCategory({ group: "armor", cat: "armor/clothing/x" }, "armor/cloth")).toBe(false);
  });

  it("still understands the older broad groups", () => {
    expect(matchesItemCategory(find("OFF_SHIELD"), "offhand")).toBe(true);
    expect(matchesItemCategory(find("BAG"), "bags")).toBe(true);
    expect(matchesItemCategory(find("MAIN_SWORD"), "weapons")).toBe(true);
    expect(matchesItemCategory(find("MAIN_SWORD"), "offhand")).toBe(false);
  });

  it("matches everything when no category is chosen", () => {
    for (const o of options) expect(matchesItemCategory(o, "")).toBe(true);
  });

  it("puts every item into exactly one leaf of the tree", () => {
    for (const o of options) {
      const leaves = ITEM_CATEGORY_VALUES.filter((id) => id === o.cat);
      expect(leaves, o.b).toHaveLength(1);
    }
  });

  it("reads the category from the page address and ignores unknown values", () => {
    expect(parseOptimizerFilters({ group: "weapons/melee/sword" }, defaults).itemGroup).toBe("weapons/melee/sword");
    expect(parseOptimizerFilters({ group: "weapons" }, defaults).itemGroup).toBe("weapons");
    expect(parseOptimizerFilters({ group: "nonsense" }, defaults).itemGroup).toBe("");
  });
});
