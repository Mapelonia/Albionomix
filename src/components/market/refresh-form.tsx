import { RefreshCw } from "lucide-react";
import { refreshMarketPricesAction } from "@/actions/market-data";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import type { MarketFilters } from "@/lib/market/filters";

/** Sends the current filters back to the server, which rebuilds the item list itself. */
export function RefreshPricesForm({ filters, disabled }: { filters: MarketFilters; disabled?: boolean }) {
  return (
    <ActionForm action={refreshMarketPricesAction} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="server" value={filters.server} />
      <input type="hidden" name="city" value={filters.city ?? ""} />
      <input type="hidden" name="q" value={filters.q} />
      <input type="hidden" name="tier" value={filters.tier ?? ""} />
      <input type="hidden" name="enchant" value={filters.enchant ?? ""} />
      <input type="hidden" name="quality" value={filters.quality ?? ""} />
      <SubmitButton disabled={disabled}>
        <RefreshCw data-icon="inline-start" />
        Get latest prices
      </SubmitButton>
      <FormMessage />
    </ActionForm>
  );
}
