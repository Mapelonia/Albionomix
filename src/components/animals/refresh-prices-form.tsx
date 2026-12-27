import { RefreshCw } from "lucide-react";
import { refreshAnimalPricesAction } from "@/actions/animals";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import type { AnimalParams } from "@/lib/animals/types";
/** Sends the calculation settings back to the server, which rebuilds the item ids itself. */
export function RefreshAnimalPricesForm({ params }: { params: AnimalParams }) {
  return (
    <ActionForm action={refreshAnimalPricesAction} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="server" value={params.server} />
      <input type="hidden" name="act" value={params.activity} />
      <input type="hidden" name="animal" value={params.line} />
      <input type="hidden" name="tier" value={params.tier} />
      <input type="hidden" name="feed" value={params.feed} />
      <input type="hidden" name="loc" value={params.location} />
      <input type="hidden" name="sellCity" value={params.sellCity} />
      <SubmitButton>
        <RefreshCw data-icon="inline-start" />
        Get latest market prices
      </SubmitButton>
      <FormMessage />
    </ActionForm>
  );
}
