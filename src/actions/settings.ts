"use server";

import { revalidatePath } from "next/cache";
import { errorState, successState, validationError, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth/session";
import { logError } from "@/lib/log";
import { formDataToObject } from "@/lib/validation/forms";
import { settingsSchema } from "@/lib/validation/settings";
import { savePreferences } from "@/server/queries/preferences";
import { updateUserName } from "@/server/queries/users";

export async function saveSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();

  const parsed = settingsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationError(parsed.error);

  const { displayName, ...prefs } = parsed.data;
  try {
    await updateUserName(user.id, displayName);
    await savePreferences(user.id, prefs);
  } catch (error) {
    logError("settings.save", error);
    return errorState("Could not save your settings. Please try again.");
  }

  revalidatePath("/", "layout");
  return successState("Settings saved.");
}
