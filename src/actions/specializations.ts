"use server";

import { revalidatePath } from "next/cache";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth/session";
import { logError } from "@/lib/log";
import { nodesOfKind } from "@/lib/albion/specializations/catalog";
import type { SpecializationKind } from "@/lib/albion/specializations/types";
import { formDataToObject } from "@/lib/validation/forms";
import { levelFieldName, specializationSchema, validateLevelChanges } from "@/lib/validation/specializations";
import { acknowledgeNewSpecializations } from "@/server/queries/onboarding";
import { saveSpecializationLevels } from "@/server/queries/specializations";

async function save(kind: SpecializationKind, formData: FormData): Promise<ActionState> {
  const user = await requireUser();

  const parsed = specializationSchema(kind).safeParse(formDataToObject(formData));
  if (!parsed.success) {
    // Report which nodes are invalid by name; the form has hundreds of fields.
    const names = new Map(nodesOfKind(kind).map((n) => [levelFieldName(n.id), n.name]));
    const bad = [...new Set(parsed.error.issues.map((i) => names.get(String(i.path[0])) ?? "Unknown"))];
    const shown = bad.slice(0, 5).join(", ");
    return errorState(
      `Fix these levels and save again: ${shown}${bad.length > 5 ? ` and ${bad.length - 5} more` : ""}.`,
    );
  }

  const levels: Record<string, number> = {};
  for (const node of nodesOfKind(kind)) levels[node.id] = parsed.data[levelFieldName(node.id)];

  try {
    await saveSpecializationLevels(user.id, kind, levels);
    if (kind === "crafting") await acknowledgeNewSpecializations(user.id);
  } catch (error) {
    logError("specializations.save", error);
    return errorState("Could not save your specializations. Please try again.");
  }

  revalidatePath("/specializations");
  return successState(`${kind === "crafting" ? "Crafting" : "Refining"} specializations saved.`);
}

export type SaveLevelChangesResult = {
  ok: boolean;
  message: string;
  /** Levels now stored, by node id. Only set when ok. */
  saved: Record<string, number>;
  /** Problems by node id. Only set when not ok. */
  errors: Record<string, string>;
};

/**
 * Saves only the levels that changed, for the signed-in user. The user id comes from the session,
 * never from the request. Either every change is valid and all are saved, or nothing is saved.
 */
export async function saveSpecializationChangesAction(
  kind: SpecializationKind,
  changes: Record<string, number>,
): Promise<SaveLevelChangesResult> {
  const user = await requireUser();
  if (kind !== "crafting" && kind !== "refining") return { ok: false, message: "Unknown specialization type.", saved: {}, errors: {} };
  const checked = validateLevelChanges(kind, changes);
  if (!checked.ok) return { ok: false, message: checked.message, saved: {}, errors: checked.errors };
  try {
    await saveSpecializationLevels(user.id, kind, checked.levels);
    if (kind === "crafting") await acknowledgeNewSpecializations(user.id);
  } catch (error) {
    logError("specializations.save", error);
    return { ok: false, message: "Could not save your specializations. Please try again.", saved: {}, errors: {} };
  }
  // Everything that is worked out from specializations is recalculated on its next visit.
  for (const path of ["/specializations", "/dashboard", "/focus-optimizer", "/crafting-calculator", "/refining-calculator"]) revalidatePath(path);
  const count = Object.keys(checked.levels).length;
  return { ok: true, message: `Saved ${count} level${count === 1 ? "" : "s"}.`, saved: checked.levels, errors: {} };
}

export async function saveCraftingSpecializationsAction(_prev: ActionState, formData: FormData) {
  return save("crafting", formData);
}

export async function saveRefiningSpecializationsAction(_prev: ActionState, formData: FormData) {
  return save("refining", formData);
}

/** Hides the "new specializations" notice without changing any level. */
export async function dismissSpecsNoticeAction(): Promise<{ ok: boolean }> {
  const user = await requireUser();
  try {
    await acknowledgeNewSpecializations(user.id);
  } catch (error) {
    logError("specializations.dismiss", error);
    return { ok: false };
  }
  for (const path of ["/dashboard", "/specializations"]) revalidatePath(path);
  return { ok: true };
}
