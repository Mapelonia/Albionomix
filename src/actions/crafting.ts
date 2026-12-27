"use server";

import { revalidatePath } from "next/cache";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth/session";
import { parseCraftingParams } from "@/lib/crafting/options";
import { formDataToObject } from "@/lib/validation/forms";
import { craftingItemIds } from "@/server/crafting/calculate";
import { refreshPrices } from "@/server/market/service";
import { getPreferences } from "@/server/queries/preferences";
import { limitMarketAction } from "@/server/security/limits";

/**
 * Retrieves market prices for the materials (in the crafting city) and the product (in the selling
 * city). The ids are rebuilt on the server from the form; ids from the browser are not trusted.
 */
export async function refreshCraftingPricesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const limited = await limitMarketAction(user.id);
  if (limited) return limited;
  const prefs = await getPreferences(user.id);
  const { params, submitted } = parseCraftingParams(formDataToObject(formData), {
    server: prefs.server,
    craftCity: prefs.craftingCity,
    stationFee: prefs.craftingStationFee,
    availableFocus: prefs.focusPoints,
  });
  const ids = submitted && params.item ? craftingItemIds(params) : null;
  if (!ids) return errorState("Choose an item first.");

  // Materials are always Normal quality. The product uses the chosen quality.
  const results = [];
  if (params.craftCity === params.sellCity && params.quality === 1) {
    results.push(await refreshPrices(params.server, [...ids.materialIds, ids.productId], { cities: [params.craftCity], quality: 1 }));
  } else {
    results.push(await refreshPrices(params.server, ids.materialIds, { cities: [params.craftCity], quality: 1 }));
    results.push(await refreshPrices(params.server, [ids.productId], { cities: [params.sellCity], quality: params.quality }));
  }

  revalidatePath("/crafting-calculator");
  revalidatePath("/market-prices");

  const failed = results.find((r) => !["ok", "nothing_to_do", "partial"].includes(r.status));
  if (failed) return errorState(failed.message);
  const fetched = results.reduce((n, r) => n + r.fetchedItems, 0);
  return successState(fetched > 0 ? `Retrieved market prices for ${fetched} item${fetched === 1 ? "" : "s"}.` : "Market prices were retrieved less than 5 minutes ago.");
}
