import { RefreshCw } from "lucide-react";
import { refreshCraftingPricesAction } from "@/actions/crafting";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import type { CraftingParams } from "@/lib/crafting/types";

/** Sends the calculation settings back to the server, which rebuilds the item ids itself. */
export function RefreshCraftingPricesForm({ params }: { params: CraftingParams }) {
  return (
    <ActionForm action={refreshCraftingPricesAction} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="server" value={params.server} />
      <input type="hidden" name="item" value={params.item} />
      <input type="hidden" name="tier" value={params.tier} />
      <input type="hidden" name="ench" value={params.enchant} />
      <input type="hidden" name="quality" value={params.quality} />
      <input type="hidden" name="craftCity" value={params.craftCity} />
      <input type="hidden" name="sellCity" value={params.sellCity} />
      <SubmitButton>
        <RefreshCw data-icon="inline-start" />
        Get latest market prices
      </SubmitButton>
      <FormMessage />
    </ActionForm>
  );
}
