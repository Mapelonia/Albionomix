import { RefreshCw } from "lucide-react";
import { refreshRefiningPricesAction } from "@/actions/refining";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import type { RefiningParams } from "@/lib/refining/types";

/** Sends the calculation settings back to the server, which rebuilds the item ids itself. */
export function RefreshRefiningPricesForm({ params }: { params: RefiningParams }) {
  return (
    <ActionForm action={refreshRefiningPricesAction} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="server" value={params.server} />
      <input type="hidden" name="line" value={params.line} />
      <input type="hidden" name="tier" value={params.tier} />
      <input type="hidden" name="ench" value={params.enchant} />
      <input type="hidden" name="refineCity" value={params.refineCity} />
      <input type="hidden" name="sellCity" value={params.sellCity} />
      <SubmitButton>
        <RefreshCw data-icon="inline-start" />
        Get latest market prices
      </SubmitButton>
      <FormMessage />
    </ActionForm>
  );
}
