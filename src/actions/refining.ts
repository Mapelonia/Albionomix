"use server";

import { revalidatePath } from "next/cache";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth/session";
import { parseRefiningParams } from "@/lib/refining/options";
import { formDataToObject } from "@/lib/validation/forms";
import { refiningItemIds } from "@/server/refining/calculate";
import { refreshPrices } from "@/server/market/service";
import { getPreferences } from "@/server/queries/preferences";
import { limitMarketAction } from "@/server/security/limits";

/**
 * Retrieves market prices for the raw and refined materials (in the refining city) and the product
 * (in the selling city). Item ids are rebuilt on the server from the form; ids from the browser
 * are not trusted.
 */
export async function refreshRefiningPricesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const limited = await limitMarketAction(user.id);
  if (limited) return limited;
  const prefs = await getPreferences(user.id);
  const { params, submitted } = parseRefiningParams(formDataToObject(formData), {
    server: prefs.server,
    refineCity: prefs.refiningCity,
    stationFee: prefs.refiningStationFee,
    availableFocus: prefs.focusPoints,
  });
  const ids = submitted && params.line ? refiningItemIds(params) : null;
  if (!ids) return errorState("Choose a resource first.");

  const results = [];
  if (params.refineCity === params.sellCity) {
    results.push(await refreshPrices(params.server, [...ids.materialIds, ids.productId], { cities: [params.refineCity], quality: 1 }));
  } else {
    results.push(await refreshPrices(params.server, ids.materialIds, { cities: [params.refineCity], quality: 1 }));
    results.push(await refreshPrices(params.server, [ids.productId], { cities: [params.sellCity], quality: 1 }));
  }

  revalidatePath("/refining-calculator");
  revalidatePath("/market-prices");

  const failed = results.find((r) => !["ok", "nothing_to_do", "partial"].includes(r.status));
  if (failed) return errorState(failed.message);
  const fetched = results.reduce((n, r) => n + r.fetchedItems, 0);
  return successState(fetched > 0 ? `Retrieved market prices for ${fetched} item${fetched === 1 ? "" : "s"}.` : "Market prices were retrieved less than 5 minutes ago.");
}
