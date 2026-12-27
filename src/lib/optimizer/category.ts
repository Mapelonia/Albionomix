import { EQUIPMENT_TREE, isWithin, type CategoryNode } from "@/lib/crafting/equipment-tree";
import { CRAFTING_GROUPS } from "@/lib/crafting/types";

/**
 * Item category filter of the Focus Optimizer. A value is a category of the equipment browser
 * ("armor", "armor/cloth", "armor/cloth/robes") or one of the older broad groups kept so saved
 * links still work ("offhand", "bags", "capes", "gathering").
 */
const walk = (nodes: CategoryNode[]): CategoryNode[] => nodes.flatMap((n) => [n, ...walk(n.children ?? [])]);

export const ITEM_CATEGORY_VALUES: readonly string[] = [...new Set([...walk(EQUIPMENT_TREE).map((n) => n.id), ...CRAFTING_GROUPS.map((g) => g.key as string)])];

/** True when the item is in the chosen category. An empty filter matches everything. */
export function matchesItemCategory(option: { group: string; cat: string }, filter: string): boolean {
  if (!filter) return true;
  return option.group === filter || isWithin(option.cat, filter);
}
