"use client";

import { saveCalculatorPriceAction } from "@/actions/calculator";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import { Input } from "@/components/ui/input";
import { ItemIcon } from "@/components/specializations/item-icon";

/** One item whose price the player can set by hand. Saving an empty box removes the manual price. */
export function ManualPriceRow({
  server,
  itemId,
  name,
  role,
  city,
  quality,
  priceType,
  manualPrice,
  current,
}: {
  server: string;
  itemId: string;
  name: string;
  role: "Material" | "Product";
  city: string;
  quality: number;
  priceType: "sell" | "buy";
  manualPrice: number | null;
  /** The price as the calculation uses it, rendered by the server. */
  current: React.ReactNode;
}) {
  const inputId = `mp-${role}-${itemId}`;
  return (
    <li className="rounded-md border border-border p-2.5">
      <ActionForm action={saveCalculatorPriceAction} className="grid gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] sm:items-center">
        <input type="hidden" name="server" value={server} />
        <input type="hidden" name="itemId" value={itemId} />
        <input type="hidden" name="city" value={city} />
        <input type="hidden" name="quality" value={quality} />
        <input type="hidden" name="priceType" value={priceType} />
        <div className="flex min-w-0 items-center gap-2.5">
          <ItemIcon item={itemId} size={32} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {role} · {city} · {priceType === "sell" ? "lowest sell order" : "highest buy order"}
            </p>
          </div>
        </div>
        <div className="text-sm sm:text-right">{current}</div>
        <div className="flex items-center gap-2">
          <label htmlFor={inputId} className="sr-only">
            Your price for {name}
          </label>
          <Input
            id={inputId}
            name="price"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            defaultValue={manualPrice ?? ""}
            placeholder="Price"
            className="w-28 font-mono"
          />
          <SubmitButton className="shrink-0">Save</SubmitButton>
        </div>
        <FormMessage className="sm:col-span-3" />
      </ActionForm>
    </li>
  );
}
