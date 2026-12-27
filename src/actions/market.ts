"use server";

import { revalidatePath } from "next/cache";
import { LIMITS } from "@/config/albion";
import { errorState, successState, validationError, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth/session";
import { logError } from "@/lib/log";
import type { PriceType } from "@/lib/market/pricing";
import { formDataToObject } from "@/lib/validation/forms";
import {
  manualPricesSchema,
  pricingModeSchema,
  resetAllOverridesSchema,
  resetOverrideSchema,
} from "@/lib/validation/market";
import { setPricingMode } from "@/server/queries/preferences";
import {
  countOverrides,
  deleteAllOverrides,
  deleteOverrideOfType,
  deleteOverridesForKey,
  overrideExists,
  upsertOverride,
} from "@/server/queries/price-overrides";

/**
 * Prices are computed when a page is rendered, from the saved overrides and the cached market
 * prices. So after any change it is enough to refresh every page that shows prices.
 */
function refreshPriceViews() {
  for (const path of ["/market-prices", "/crafting-calculator", "/refining-calculator", "/focus-optimizer", "/dashboard"]) revalidatePath(path);
}

/**
 * Adds or edits the manual sell and buy prices of one item, city and quality on one server.
 * Saving a price with the same identity updates it. In edit mode an empty box removes that price.
 */
export async function saveManualPricesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();

  const parsed = manualPricesSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationError(parsed.error);

  const { intent, sellPrice, buyPrice, ...key } = parsed.data;
  const entries: [PriceType, number | undefined][] = [["sell", sellPrice], ["buy", buyPrice]];

  try {
    let atCap: boolean | undefined;
    for (const [type, price] of entries) {
      if (price === undefined) {
        if (intent === "edit") await deleteOverrideOfType(user.id, key, type);
        continue;
      }
      // The cap only stops new prices; editing an existing one is always allowed.
      if (!(await overrideExists(user.id, key, type))) {
        atCap ??= (await countOverrides(user.id)) >= LIMITS.overridesPerUser;
        if (atCap) return errorState(`You can store up to ${LIMITS.overridesPerUser} manual prices. Remove some to add more.`);
      }
      await upsertOverride(user.id, key, type, price);
    }
  } catch (error) {
    logError("prices.save", error);
    return errorState("Could not save the prices. Please try again.");
  }

  refreshPriceViews();
  return successState(
    sellPrice === undefined && buyPrice === undefined
      ? "Manual prices removed. This item now uses the market price."
      : "Manual prices saved.",
  );
}

/** Back to automatic for one item, city and quality: removes both its sell and buy prices. */
export async function resetPriceOverrideAction(formData: FormData) {
  const user = await requireUser();
  const parsed = resetOverrideSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return;

  await deleteOverridesForKey(user.id, parsed.data);
  refreshPriceViews();
}

/** Back to automatic for everything the user set on one server. */
export async function resetAllPriceOverridesAction(formData: FormData) {
  const user = await requireUser();
  const parsed = resetAllOverridesSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return;

  await deleteAllOverrides(user.id, parsed.data.server);
  refreshPriceViews();
}

export async function setPricingModeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = pricingModeSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationError(parsed.error);

  try {
    await setPricingMode(user.id, parsed.data.pricingMode);
  } catch (error) {
    logError("prices.mode", error);
    return errorState("Could not change the price source. Please try again.");
  }

  refreshPriceViews();
  revalidatePath("/settings");
  return successState("Price source updated.");
}
