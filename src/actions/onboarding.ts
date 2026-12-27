"use server";

import { revalidatePath } from "next/cache";
import { SERVER_VALUES, type AlbionServer } from "@/config/albion";
import { requireUser } from "@/lib/auth/session";
import { logError } from "@/lib/log";
import { validateLevelChanges } from "@/lib/validation/specializations";
import { accountExists, markOnboardingComplete } from "@/server/queries/onboarding";
import { getPreferences, savePreferences } from "@/server/queries/preferences";
import { saveSpecializationLevels } from "@/server/queries/specializations";

export type CompleteOnboardingResult = { ok: boolean; message: string };

/**
 * Finishes the first-time setup for the signed-in user: saves the chosen server and the levels
 * that were entered (everything else stays 0), then marks the setup as done. The user id comes
 * from the session. Every level is checked against its own maximum before anything is written.
 * Running it again with the same input is harmless.
 */
export async function completeOnboardingAction(input: {
  server: AlbionServer;
  crafting: Record<string, number>;
  refining: Record<string, number>;
}): Promise<CompleteOnboardingResult> {
  const user = await requireUser();
  if (!SERVER_VALUES.includes(input?.server)) return { ok: false, message: "Choose a server." };

  const crafting = Object.keys(input.crafting ?? {}).length > 0 ? validateLevelChanges("crafting", input.crafting) : null;
  const refining = Object.keys(input.refining ?? {}).length > 0 ? validateLevelChanges("refining", input.refining) : null;
  for (const checked of [crafting, refining]) {
    if (checked && !checked.ok) return { ok: false, message: checked.message };
  }

  try {
    if (!(await accountExists(user.id))) {
      return { ok: false, message: "This account no longer exists, so nothing can be saved. Sign out and create it again." };
    }
    if (crafting?.ok) await saveSpecializationLevels(user.id, "crafting", crafting.levels);
    if (refining?.ok) await saveSpecializationLevels(user.id, "refining", refining.levels);
    const prefs = await getPreferences(user.id);
    await savePreferences(user.id, { ...prefs, server: input.server });
    await markOnboardingComplete(user.id);
  } catch (error) {
    logError("onboarding.complete", error);
    return { ok: false, message: "Could not save your setup. Nothing is lost, please try again." };
  }

  for (const path of ["/dashboard", "/specializations", "/settings", "/focus-optimizer", "/crafting-calculator", "/refining-calculator", "/market-prices"]) {
    revalidatePath(path);
  }
  return { ok: true, message: "Setup saved." };
}
