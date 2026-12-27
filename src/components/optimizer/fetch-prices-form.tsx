import { RefreshCw } from "lucide-react";
import { fetchOptimizerPricesAction } from "@/actions/optimizer";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import type { OptimizerFilters } from "@/lib/optimizer/types";

/** Sends the current filters back; the server works out which prices are missing. */
export function FetchOptimizerPricesForm({ filters }: { filters: OptimizerFilters }) {
  return (
    <ActionForm action={fetchOptimizerPricesAction} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="server" value={filters.server} />
      <input type="hidden" name="activity" value={filters.activity} />
      <input type="hidden" name="group" value={filters.itemGroup} />
      <input type="hidden" name="resource" value={filters.resource} />
      <input type="hidden" name="tier" value={filters.tier ?? ""} />
      <input type="hidden" name="ench" value={filters.enchant ?? ""} />
      <input type="hidden" name="city" value={filters.city} />
      <input type="hidden" name="sellCity" value={filters.sellCity} />
      <input type="hidden" name="profit" value={filters.profitableOnly ? "profitable" : "all"} />
      <input type="hidden" name="fp" value={filters.availableFocus} />
      <input type="hidden" name="maxq" value={filters.maxCrafts} />
      <input type="hidden" name="age" value={filters.maxAgeHours === null ? "any" : filters.maxAgeHours} />
      <input type="hidden" name="sale" value={filters.saleMethod} />
      <input type="hidden" name="basis" value={filters.materialBasis} />
      <SubmitButton>
        <RefreshCw data-icon="inline-start" />
        Get missing market prices
      </SubmitButton>
      <FormMessage />
    </ActionForm>
  );
}
