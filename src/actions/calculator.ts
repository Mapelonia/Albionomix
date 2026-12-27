"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { LIMITS } from "@/config/albion";
import { errorState, successState, validationError, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth/session";
import { CALCULATOR_PATHS, pickRemembered, type CalculatorKind } from "@/lib/calculators/common";
import { parseAnimalParams } from "@/lib/animals/options";
import { parseCraftingParams } from "@/lib/crafting/options";
import { logError } from "@/lib/log";
import { parseRefiningParams } from "@/lib/refining/options";
import { formDataToObject } from "@/lib/validation/forms";
import { overrideKeySchema } from "@/lib/validation/market";
import { deleteCalculatorSelection, saveCalculatorSelection } from "@/server/queries/calculator-selections";
import { getPreferences } from "@/server/queries/preferences";
import { deleteOverrideOfType, countOverrides, overrideExists, upsertOverride } from "@/server/queries/price-overrides";

const kindSchema = z.enum(["crafting", "refining", "animals"]);

/**
 * Remembers what the player just calculated, so the calculator opens on it next time. Only values
 * that pass the same checks as the page address are kept. Returns nothing the page depends on: a
 * failure here must never stop a calculation.
 */
export async function saveCalculatorSelectionAction(kind: CalculatorKind, values: Record<string, string>): Promise<{ saved: boolean }> {
  const user = await requireUser();
  const k = kindSchema.safeParse(kind);
  if (!k.success || typeof values !== "object" || values === null) return { saved: false };
  try {
    const prefs = await getPreferences(user.id);
    const ok =
      k.data === "crafting"
        ? (() => {
            const r = parseCraftingParams(values, {
              server: prefs.server,
              craftCity: prefs.craftingCity,
              stationFee: prefs.craftingStationFee,
              availableFocus: prefs.focusPoints,
            });
            return r.submitted && !r.error;
          })()
        : k.data === "animals"
          ? (() => {
              const r = parseAnimalParams(values, {
                server: prefs.server,
                location: prefs.craftingCity,
                stationFee: prefs.craftingStationFee,
                availableFocus: prefs.focusPoints,
              });
              return r.submitted && !r.error;
            })()
          : (() => {
            const r = parseRefiningParams(values, {
              server: prefs.server,
              refineCity: prefs.refiningCity,
              stationFee: prefs.refiningStationFee,
              availableFocus: prefs.focusPoints,
            });
            return r.submitted && !r.error;
          })();
    if (!ok) return { saved: false };
    await saveCalculatorSelection(user.id, k.data, pickRemembered(k.data, values));
    return { saved: true };
  } catch (error) {
    logError("calculator.save", error);
    return { saved: false };
  }
}

/**
 * Back to defaults: forgets the remembered calculation and opens the calculator empty. Only the
 * remembered selection is removed. Specialization levels and manual prices are not touched.
 */
export async function resetCalculatorAction(formData: FormData) {
  const user = await requireUser();
  const kind = kindSchema.safeParse(formData.get("kind"));
  if (!kind.success) return;
  try {
    await deleteCalculatorSelection(user.id, kind.data);
  } catch (error) {
    logError("calculator.reset", error);
  }
  redirect(CALCULATOR_PATHS[kind.data]);
}

const priceSchema = overrideKeySchema.extend({
  priceType: z.enum(["sell", "buy"]),
  /** Empty removes the manual price of this type. */
  price: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.coerce
      .number({ error: "The price must be a number" })
      .int("The price must be a whole number")
      .min(1, "The price must be at least 1")
      .max(LIMITS.priceMax, `The price must be at most ${LIMITS.priceMax.toLocaleString("en-US")}`)
      .optional(),
  ),
});

/**
 * Sets or removes ONE manual price (sell or buy) of one item, city and quality from inside a
 * calculator. Unlike the Market Prices form it never touches the other price type of that item.
 */
export async function saveCalculatorPriceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = priceSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const { priceType, price, ...key } = parsed.data;
  try {
    if (price === undefined) {
      await deleteOverrideOfType(user.id, key, priceType);
    } else {
      if (!(await overrideExists(user.id, key, priceType)) && (await countOverrides(user.id)) >= LIMITS.overridesPerUser) {
        return errorState(`You can store up to ${LIMITS.overridesPerUser} manual prices. Remove some to add more.`);
      }
      await upsertOverride(user.id, key, priceType, price);
    }
  } catch (error) {
    logError("calculator.price", error);
    return errorState("Could not save the price. Please try again.");
  }
  for (const path of ["/market-prices", "/crafting-calculator", "/refining-calculator", "/animal-production", "/focus-optimizer", "/dashboard"]) revalidatePath(path);
  return successState(price === undefined ? "Your price was removed." : "Your price was saved.");
}
