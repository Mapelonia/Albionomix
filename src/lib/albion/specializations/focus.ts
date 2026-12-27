import { getNode, NODES } from "./catalog";
import type { SpecializationLevels, SpecializationNode } from "./types";

/**
 * Groundwork for Focus cost calculations.
 *
 * The game data gives each node a list of bonuses to Focus cost efficiency: a raw value per
 * level, a tier range, and which items it covers. This module adds up those contributions for a
 * target using the user's saved levels. The result is in raw game-data units. Turning it into
 * a Focus cost (the conversion and the base cost of an item) is left to the calculation layer,
 * so nothing here is a Focus cost yet.
 */

export type FocusTarget =
  /** A craftable item line, for example "CRAFT_SWORDS_SWORD", at an item tier. */
  | { kind: "crafting"; specializationId: string; tier: number }
  /** A refined resource at a tier, for example resource "ore" tier 5. */
  | { kind: "refining"; resource: string; tier: number };

export type FocusContribution = {
  nodeId: string;
  level: number;
  perLevel: number;
  /** level * perLevel */
  value: number;
};

function inTier(b: { minTier: number; maxTier: number }, tier: number) {
  return tier >= b.minTier && tier <= b.maxTier;
}

function contributionsFrom(
  node: SpecializationNode,
  levels: SpecializationLevels,
  tier: number,
  appliesTo: "self" | "group",
): FocusContribution[] {
  const level = levels[node.id] ?? 0;
  if (level === 0) return [];
  return node.focus
    .filter((b) => b.appliesTo === appliesTo && inTier(b, tier))
    .map((b) => ({ nodeId: node.id, level, perLevel: b.perLevel, value: level * b.perLevel }));
}

/** Every node that adds to the Focus efficiency of `target`, with its contribution. */
export function focusContributions(target: FocusTarget, levels: SpecializationLevels): FocusContribution[] {
  if (target.kind === "refining") {
    // All refining nodes of the same resource contribute where their tier range covers the target tier.
    return NODES.filter((n) => n.kind === "refining" && n.group === target.resource).flatMap((n) =>
      contributionsFrom(n, levels, target.tier, "self"),
    );
  }

  const spec = getNode(target.specializationId);
  if (!spec || spec.kind !== "crafting" || spec.role !== "specialization") return [];
  const mastery = spec.parentId ? getNode(spec.parentId) : undefined;
  const siblings = NODES.filter((n) => n.parentId === spec.parentId && n.id !== spec.id);

  return [
    ...(mastery ? contributionsFrom(mastery, levels, target.tier, "self") : []),
    ...contributionsFrom(spec, levels, target.tier, "self"),
    ...siblings.flatMap((s) => contributionsFrom(s, levels, target.tier, "group")),
  ];
}

/** Sum of the contributions, in raw game-data units. */
export function rawFocusBonus(target: FocusTarget, levels: SpecializationLevels): number {
  return focusContributions(target, levels).reduce((sum, c) => sum + c.value, 0);
}
