"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MARKET_LOCATIONS } from "@/config/market";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { isValidItemId } from "@/lib/albion/items";
import { requireUser } from "@/lib/auth/session";
import { parseMarketFilters, selectItems } from "@/lib/market/filters";
import { formDataToObject } from "@/lib/validation/forms";
import { refreshHistory, refreshPrices } from "@/server/market/service";
import { getPreferences } from "@/server/queries/preferences";
import { limitMarketAction } from "@/server/security/limits";

/**
 * Retrieves prices for the items matched by the current filters. The item ids are rebuilt on the
 * server from the filters; ids sent by the browser are never trusted.
 */
export async function refreshMarketPricesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const limited = await limitMarketAction(user.id);
  if (limited) return limited;
  const prefs = await getPreferences(user.id);
  const filters = parseMarketFilters(formDataToObject(formData), prefs.server);

  const selection = selectItems(filters);
  if (selection.itemIds.length === 0) {
    return errorState("Search for an item first. Nothing matched the current filters.");
  }

  const result = await refreshPrices(filters.server, selection.itemIds, {
    cities: filters.city ? [filters.city] : null,
    quality: filters.quality,
  });

  revalidatePath("/market-prices");
  return result.status === "ok" || result.status === "nothing_to_do"
    ? successState(result.message)
    : errorState(result.message);
}

const historyInput = z.object({
  server: z.enum(["americas", "asia", "europe"]),
  itemId: z.string().max(80).refine(isValidItemId, "Invalid item id"),
  city: z.enum(MARKET_LOCATIONS),
  quality: z.coerce.number().int().min(1).max(5),
});

export async function refreshMarketHistoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const limited = await limitMarketAction(user.id);
  if (limited) return limited;
  const parsed = historyInput.safeParse(formDataToObject(formData));
  if (!parsed.success) return errorState("Could not read the history request.");

  const { server, ...key } = parsed.data;
  const result = await refreshHistory(server, key);

  revalidatePath("/market-prices");
  return result.status === "ok" || result.status === "cached" ? successState(result.message) : errorState(result.message);
}
