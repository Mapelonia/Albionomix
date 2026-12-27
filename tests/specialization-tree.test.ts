import { sampleBase } from "@/lib/crafting/equipment-tree";
import { describe, expect, it } from "vitest";
import { getFamily } from "@/lib/albion/items";
import { nodesOfKind, toUiNode } from "@/lib/albion/specializations/catalog";
import { CRAFTING_SPEC_TREE, MASTERY_CATEGORY, REFINING_SPEC_TREE, leafOfNode, nodeImageId } from "@/lib/albion/specializations/tree";
import type { CategoryNode } from "@/lib/crafting/equipment-tree";
import { validateLevelChanges } from "@/lib/validation/specializations";

const walk = (nodes: CategoryNode[]): CategoryNode[] => nodes.flatMap((n) => [n, ...walk(n.children ?? [])]);
const leaves = (tree: CategoryNode[]) => walk(tree).filter((n) => !n.children);

const crafting = nodesOfKind("crafting").map(toUiNode);
const refining = nodesOfKind("refining").map(toUiNode);

describe("specialization categories", () => {
  it("puts every crafting node in an existing leaf, and every leaf has nodes", () => {
    const leafIds = new Set(leaves(CRAFTING_SPEC_TREE).map((l) => l.id));
    const stray = crafting.filter((n) => !leafIds.has(leafOfNode("crafting", n) ?? "")).map((n) => n.id);
    expect(stray).toEqual([]);
    const used = new Set(crafting.map((n) => leafOfNode("crafting", n)));
    expect([...leafIds].filter((id) => !used.has(id))).toEqual([]);
  });

  it("maps every mastery of the game data and nothing else", () => {
    const masteries = crafting.filter((n) => n.role === "mastery").map((n) => n.id).sort();
    expect(Object.keys(MASTERY_CATEGORY).sort()).toEqual(masteries);
  });

  it("keeps a specialization in the category of its mastery", () => {
    for (const n of crafting.filter((x) => x.role === "specialization")) {
      expect(n.parentId, n.id).toBeTruthy();
      expect(leafOfNode("crafting", n), n.id).toBe(MASTERY_CATEGORY[n.parentId!]);
    }
  });

  it("reuses the equipment hierarchy", () => {
    expect(CRAFTING_SPEC_TREE.map((n) => n.label)).toEqual(["Armor", "Weapons", "Other Equipment", "Consumables", "Animal Breeding"]);
    const robes = walk(CRAFTING_SPEC_TREE).find((n) => n.id === "armor/cloth/robes")!;
    expect(robes.label).toBe("Robes");
    const robeNodes = crafting.filter((n) => leafOfNode("crafting", n) === robes.id).map((n) => n.name);
    expect(robeNodes).toContain("Mage Robe");
    expect(robeNodes).toContain("Cloth Robe Crafter");
  });

  it("has a real item for every category picture", () => {
    for (const n of walk(CRAFTING_SPEC_TREE)) expect(getFamily(sampleBase(n.sample)), n.id).toBeDefined();
  });

  it("groups refining by resource", () => {
    expect(REFINING_SPEC_TREE.map((n) => n.label)).toEqual(["Ore", "Fiber", "Hide", "Wood", "Stone"]);
    for (const l of REFINING_SPEC_TREE) expect(refining.filter((n) => leafOfNode("refining", n) === l.id)).toHaveLength(5);
  });

  it("draws refining nodes at their own tier", () => {
    const t5 = refining.find((n) => n.group === "ore" && n.tier === 5)!;
    expect(nodeImageId(t5)).toMatch(/^T5_/);
  });
});

describe("level limits and validation", () => {
  it("takes every limit from the game data", () => {
    expect(new Set([...crafting, ...refining].map((n) => n.maxLevel))).toEqual(new Set([100]));
  });

  it("accepts whole numbers within a node's limit", () => {
    const id = crafting[0].id;
    expect(validateLevelChanges("crafting", { [id]: 0 })).toEqual({ ok: true, levels: { [id]: 0 } });
    expect(validateLevelChanges("crafting", { [id]: 100 }).ok).toBe(true);
  });

  it("rejects out-of-range, fractional, text and unknown ids, saving nothing", () => {
    const id = crafting[0].id;
    for (const bad of [101, -1, 1.5, "5", null, Number.NaN]) {
      const r = validateLevelChanges("crafting", { [id]: bad, [crafting[1].id]: 5 });
      expect(r.ok, String(bad)).toBe(false);
    }
    expect(validateLevelChanges("crafting", { NOT_A_NODE: 5 }).ok).toBe(false);
  });

  it("does not accept a node of the other kind", () => {
    expect(validateLevelChanges("crafting", { [refining[0].id]: 5 }).ok).toBe(false);
    expect(validateLevelChanges("refining", { [crafting[0].id]: 5 }).ok).toBe(false);
  });

  it("rejects empty or malformed input", () => {
    expect(validateLevelChanges("crafting", {}).ok).toBe(false);
    expect(validateLevelChanges("crafting", null).ok).toBe(false);
    expect(validateLevelChanges("crafting", [1, 2]).ok).toBe(false);
  });
});
