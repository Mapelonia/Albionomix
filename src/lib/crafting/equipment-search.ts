import { pathTo } from "@/lib/crafting/equipment-tree";
import type { ItemOption } from "@/lib/crafting/types";

type Entry = { option: ItemOption; names: string[]; extra: string; label: string };

const cache = new WeakMap<readonly ItemOption[], Entry[]>();

function entries(options: readonly ItemOption[]): Entry[] {
  let list = cache.get(options);
  if (!list) {
    list = options.map((option) => {
      const labels = pathTo(option.cat).map((n) => n.label);
      const names = [...new Set([option.name, ...Object.values(option.tn ?? {})])].map((n) => n.toLowerCase());
      return {
        option,
        names,
        // Category words and the raw id also match, so "robe" or "main sword" find the right items.
        extra: `${labels.join(" ").toLowerCase()} ${option.b.toLowerCase().replaceAll("_", " ")}`,
        label: labels.join(" > "),
      };
    });
    cache.set(options, list);
  }
  return list;
}

/** Category path of an item as text, for example "Armor > Cloth > Robes". */
export function categoryLabel(option: ItemOption): string {
  return pathTo(option.cat)
    .map((n) => n.label)
    .join(" > ");
}

/**
 * Items whose name, category or id contain every word of the query (partial matches count).
 * Name matches come first: exact, then names that start with the query, then the rest.
 */
export function searchEquipment(
  options: readonly ItemOption[],
  query: string,
  limit: number,
): { results: ItemOption[]; total: number } {
  const q = query.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length === 0) return { results: [], total: 0 };
  const ranked: { option: ItemOption; rank: number }[] = [];
  for (const e of entries(options)) {
    const nameText = e.names.join(" ");
    const hay = `${nameText} ${e.extra}`;
    if (!words.every((w) => hay.includes(w))) continue;
    const rank = e.names.includes(q) ? 0 : e.names.some((n) => n.startsWith(q)) ? 1 : words.every((w) => nameText.includes(w)) ? 2 : 3;
    ranked.push({ option: e.option, rank });
  }
  ranked.sort((a, b) => a.rank - b.rank || a.option.name.localeCompare(b.option.name));
  return { results: ranked.slice(0, limit).map((r) => r.option), total: ranked.length };
}
