import type { ItemOption } from "@/lib/crafting/types";

/** Name of an item at a tier. Some families change name with the tier. */
export function optionName(o: ItemOption, tier: number): string {
  return o.tn?.[tier] ?? o.name;
}

/**
 * Tier, enchantment and quality an item ends up with when chosen while the form holds the given
 * values. The tier stays when the item has it, otherwise the first tier from 4 up (or the first
 * tier). Enchantment is capped at what that tier allows, and quality is Normal when the item has
 * no quality.
 */
export function resolveSelection(o: ItemOption | undefined, tier: number, enchant: number, quality: number) {
  if (!o) return { tier, enchant: 0, quality: 1 };
  const t = o.tiers.some((x) => x.t === tier) ? tier : (o.tiers.find((x) => x.t >= 4) ?? o.tiers[0]).t;
  const max = o.tiers.find((x) => x.t === t)?.e ?? 0;
  return { tier: t, enchant: Math.min(enchant, max), quality: o.q ? quality : 1 };
}

/** Market and render service id of equipment, for example T4_MAIN_SWORD@2. Equipment uses the @ form for enchantments. */
export const equipmentItemId = (base: string, tier: number, enchant: number) => `T${tier}_${base}${enchant > 0 ? `@${enchant}` : ""}`;
