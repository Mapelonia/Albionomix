import { setPricingModeAction } from "@/actions/market";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import { MODE_LABELS, PRICING_MODES, type PricingMode } from "@/lib/market/pricing";

/** Chooses which prices calculations use. Saved to the account. */
export function PricingModeForm({ mode }: { mode: PricingMode }) {
  return (
    <ActionForm action={setPricingModeAction} className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="sr-only">Price source</legend>
        <div className="grid gap-2 md:grid-cols-3">
          {PRICING_MODES.map((m) => (
            <label
              key={m}
              className="flex cursor-pointer gap-3 rounded-lg border border-border p-3 text-sm transition-colors has-[:checked]:border-primary/60 has-[:checked]:bg-primary/5"
            >
              <input type="radio" name="pricingMode" value={m} defaultChecked={m === mode} className="mt-1 accent-[var(--primary)]" />
              <span className="space-y-0.5">
                <span className="block font-medium">{MODE_LABELS[m].label}</span>
                <span className="block text-xs text-muted-foreground">{MODE_LABELS[m].description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>Use this price source</SubmitButton>
        <FormMessage />
      </div>
    </ActionForm>
  );
}
