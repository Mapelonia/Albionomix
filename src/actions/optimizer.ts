"use server";

import { revalidatePath } from "next/cache";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth/session";
import { requestTime } from "@/lib/market/freshness";
import { parseOptimizerFilters } from "@/lib/optimizer/filters";
import { formDataToObject } from "@/lib/validation/forms";
import { refreshPrices } from "@/server/market/service";
import { runOptimizer } from "@/server/optimizer/run";
import { getPreferences } from "@/server/queries/preferences";
import { limitMarketAction } from "@/server/security/limits";

/**
 * Retrieves market prices that the current optimizer filters were missing or found too old.
 * The list of items comes from running the optimizer on the server, never from the browser.
 * Each call fetches at most one refresh worth of items; run it again to continue.
 */
export async function fetchOptimizerPricesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const limited = await limitMarketAction(user.id);
  if (limited) return limited;
  const prefs = await getPreferences(user.id);
  const filters = parseOptimizerFilters(formDataToObject(formData), { server: prefs.server, availableFocus: prefs.focusPoints });

  const result = await runOptimizer(user.id, filters, prefs, requestTime());
  const ids = [...new Set(result.missing.map((m) => m.itemId))];
  const cities = [...new Set(result.missing.map((m) => m.city))];
  if (ids.length === 0) return successState("Nothing is missing for these filters.");

  const refreshed = await refreshPrices(filters.server, ids, { cities, quality: 1 });
  revalidatePath("/focus-optimizer");
  revalidatePath("/market-prices");

  if (!["ok", "partial", "nothing_to_do"].includes(refreshed.status)) return errorState(refreshed.message);
  const remaining = ids.length - refreshed.fetchedItems - refreshed.skippedFresh;
  return successState(
    refreshed.fetchedItems > 0
      ? `Retrieved prices for ${refreshed.fetchedItems} of ${ids.length} missing items.${remaining > 0 ? " Run it again to continue." : ""}`
      : refreshed.message,
  );
}
