import { z } from "zod";
import { getNode, nodesOfKind } from "@/lib/albion/specializations/catalog";
import type { SpecializationKind } from "@/lib/albion/specializations/types";
import { integer } from "@/lib/validation/forms";

export const levelFieldName = (nodeId: string) => `level:${nodeId}`;

/**
 * Schema for form fields named `level:<nodeId>`. Each node is validated against its own
 * maximum level from the game data. Fields for unknown node ids are ignored.
 */
export function specializationSchema(kind: SpecializationKind) {
  const shape: Record<string, z.ZodType<number>> = {};
  for (const node of nodesOfKind(kind)) {
    shape[levelFieldName(node.id)] = integer(0, node.maxLevel, node.name);
  }
  return z.object(shape);
}

export type LevelChangesResult =
  | { ok: true; levels: Record<string, number> }
  | { ok: false; errors: Record<string, string>; message: string };

/**
 * Checks a set of changed levels (node id to level). Every id must be a node of this kind and every
 * level a whole number from 0 to that node's own maximum in the game data. Nothing is accepted
 * unless everything is valid.
 */
export function validateLevelChanges(kind: SpecializationKind, changes: unknown): LevelChangesResult {
  const max = nodesOfKind(kind).length;
  if (typeof changes !== "object" || changes === null || Array.isArray(changes)) {
    return { ok: false, errors: {}, message: "Nothing to save." };
  }
  const entries = Object.entries(changes as Record<string, unknown>);
  if (entries.length === 0) return { ok: false, errors: {}, message: "There are no changes to save." };
  if (entries.length > max) return { ok: false, errors: {}, message: "Too many changes in one request." };

  const levels: Record<string, number> = {};
  const errors: Record<string, string> = {};
  for (const [id, value] of entries) {
    const node = getNode(id);
    if (!node || node.kind !== kind) {
      errors[id] = "Unknown specialization.";
      continue;
    }
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > node.maxLevel) {
      errors[id] = `${node.name} must be a whole number from 0 to ${node.maxLevel}.`;
      continue;
    }
    levels[id] = value;
  }
  const bad = Object.keys(errors);
  if (bad.length > 0) {
    const names = bad.slice(0, 3).map((id) => getNode(id)?.name ?? "Unknown");
    return {
      ok: false,
      errors,
      message: `Fix these levels and save again: ${names.join(", ")}${bad.length > 3 ? ` and ${bad.length - 3} more` : ""}.`,
    };
  }
  return { ok: true, levels };
}
