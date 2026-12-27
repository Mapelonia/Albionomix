"use server";
import { revalidatePath } from "next/cache";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth/session";
import { parseAnimalParams } from "@/lib/animals/options";
import { formDataToObject } from "@/lib/validation/forms";
import { animalItemIds } from "@/server/animals/calculate";
import { refreshPrices } from "@/server/market/service";
import { getPreferences } from "@/server/queries/preferences";
import { limitMarketAction } from "@/server/security/limits";
/**
 * Retrieves market prices for the animals and feed (in the production city) and for what is sold
 * (in the selling city). The ids are rebuilt on the server from the form; ids from the browser are
 * not trusted.
 */
export async function refreshAnimalPricesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const limited = await limitMarketAction(user.id);
  if (limited) return limited;
  const prefs = await getPreferences(user.id);
  const { params, submitted } = parseAnimalParams(formDataToObject(formData), {
    server: prefs.server,
    location: prefs.craftingCity,
    stationFee: prefs.craftingStationFee,
    availableFocus: prefs.focusPoints,
  });
  const ids = submitted && params.line ? animalItemIds(params) : null;
  if (!ids) return errorState("Choose an animal first.");
  const results = [];
  if (params.location === params.sellCity) {
    results.push(await refreshPrices(params.server, [...ids.buy, ...ids.sell], { cities: [params.location], quality: 1 }));
  } else {
    results.push(await refreshPrices(params.server, ids.buy, { cities: [params.location], quality: 1 }));
    results.push(await refreshPrices(params.server, ids.sell, { cities: [params.sellCity], quality: 1 }));
  }
  revalidatePath("/animal-production");
  revalidatePath("/market-prices");
  const failed = results.find((r) => !["ok", "nothing_to_do", "partial"].includes(r.status));
  if (failed) return errorState(failed.message);
  const fetched = results.reduce((n, r) => n + r.fetchedItems, 0);
  return successState(fetched > 0 ? `Retrieved market prices for ${fetched} item${fetched === 1 ? "" : "s"}.` : "Market prices were retrieved less than 5 minutes ago.");
}
