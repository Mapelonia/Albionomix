"use client";

import { useState } from "react";
import { Calculator, Check, Loader2 } from "lucide-react";
import { AdvancedFields, type AccountDefaults } from "@/components/calculators/advanced-fields";
import { Disclosure } from "@/components/calculators/disclosure";
import { FocusToggle } from "@/components/calculators/focus-toggle";
import { ResetDefaultsButton } from "@/components/calculators/reset-defaults";
import { Step } from "@/components/calculators/step";
import { useCalculate } from "@/components/calculators/use-calculate";
import { Field } from "@/components/shared/field";
import { InlineMessage } from "@/components/shared/inline-message";
import { NativeSelect } from "@/components/shared/native-select";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ENCHANTMENTS } from "@/config/market";
import { MAX_REFINING_QUANTITY } from "@/lib/calculators/common";
import type { RefiningOption, RefiningParams } from "@/lib/refining/types";
import { cn } from "@/lib/utils";

const FORM_ID = "refining-form";

type FormState = {
  line: string;
  tier: number;
  enchant: number;
  refineCity: string;
  sellCity: string;
  /** True once the player picks a selling city. Until then selling follows the refining city. */
  sellChosen: boolean;
  saleMethod: string;
  focus: boolean;
};

/**
 * Guided refining form: choose a resource, set tier and enchantment, quantity, refining city and
 * Focus, then calculate. Selling city, fees, taxes, price source and manual prices are under
 * Advanced Settings and start from the account's saved values.
 */
export function RefiningForm({
  options,
  initial,
  cities,
  account,
  manualPrices,
}: {
  options: RefiningOption[];
  initial: RefiningParams;
  cities: string[];
  account: AccountDefaults;
  /** Server-rendered manual price editor for the resource last calculated. */
  manualPrices: React.ReactNode;
}) {
  const [s, setS] = useState<FormState>(() => {
    const chosen = options.find((o) => o.key === initial.line);
    return {
      line: chosen?.key ?? "",
      ...(chosen ? fit(chosen, initial.tier, initial.enchant) : { tier: initial.tier, enchant: 0 }),
      refineCity: initial.refineCity,
      sellCity: initial.sellCity,
      sellChosen: initial.sellCity !== initial.refineCity,
      saleMethod: initial.saleMethod,
      focus: initial.focus,
    };
  });
  const { onSubmit, pending, problem } = useCalculate("refining", MAX_REFINING_QUANTITY, { name: "line", message: "Choose a resource first." });

  const option = options.find((o) => o.key === s.line);
  const maxEnchant = option?.tiers.find((t) => t.t === s.tier)?.e ?? 0;
  const sellCity = s.sellChosen ? s.sellCity : s.refineCity;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Calculate refining profit</CardTitle>
        <CardDescription>Five quick steps. Fees, taxes and prices start from your saved settings, so you can calculate right away.</CardDescription>
        <CardAction>
          <ResetDefaultsButton kind="refining" />
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        <form id={FORM_ID} method="get" action="/refining-calculator" onSubmit={onSubmit} noValidate className="space-y-4">
          <Step n={1} title="Choose a resource" hint="Each one is refined into its own product.">
            <div role="group" aria-label="Resource" className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
              {options.map((o) => {
                const selected = o.key === s.line;
                return (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setS((p) => ({ ...p, line: o.key, ...fit(o, p.tier, p.enchant) }))}
                    className={cn(
                      "relative flex min-w-0 items-center gap-2.5 rounded-lg border bg-card p-2 text-left transition-colors hover:border-primary/50 hover:bg-accent/60 max-sm:min-h-14",
                      selected ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border",
                    )}
                  >
                    <ItemIcon item={`T${s.tier}_${o.raw}`} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{o.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">to {o.product}</span>
                    </span>
                    {selected && (
                      <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check aria-hidden="true" className="size-3" />
                        <span className="sr-only">Selected</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <input type="hidden" name="line" value={s.line} />
          </Step>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.3fr)]">
            <Step n={2} title="Tier and enchantment">
              <div className="grid grid-cols-2 gap-2">
                <Field label="Tier" htmlFor="rf-tier">
                  <NativeSelect
                    id="rf-tier"
                    name="tier"
                    value={s.tier}
                    disabled={!option}
                    onChange={(e) => option && setS((p) => ({ ...p, ...fit(option, Number(e.target.value), p.enchant) }))}
                  >
                    {(option?.tiers ?? [{ t: s.tier, e: 0 }]).map((t) => (
                      <option key={t.t} value={t.t}>
                        T{t.t}
                      </option>
                    ))}
                  </NativeSelect>
                  {!option && <input type="hidden" name="tier" value={s.tier} />}
                </Field>
                <Field label="Enchantment" htmlFor="rf-ench">
                  <NativeSelect id="rf-ench" name="ench" value={s.enchant} onChange={(e) => setS((p) => ({ ...p, enchant: Number(e.target.value) }))}>
                    {ENCHANTMENTS.filter((e) => e <= maxEnchant).map((e) => (
                      <option key={e} value={e}>
                        .{e}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
              {option && maxEnchant === 0 && <p className="text-xs text-muted-foreground">No enchanted version exists for this tier.</p>}
            </Step>

            <Step n={3} title="Quantity">
              <Field label="Units to make" htmlFor="rf-qty" hint="Refined units, up to 1,000,000">
                <Input
                  id="rf-qty"
                  name="qty"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_REFINING_QUANTITY}
                  step={1}
                  defaultValue={initial.quantity}
                  className="font-mono"
                />
              </Field>
            </Step>

            <Step n={4} title="Refining city">
              <Field label="City" htmlFor="rf-city" hint="Materials are priced here, and its bonuses apply.">
                <NativeSelect id="rf-city" name="refineCity" value={s.refineCity} onChange={(e) => setS((p) => ({ ...p, refineCity: e.target.value }))}>
                  {cities.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </NativeSelect>
              </Field>
            </Step>

            <Step n={5} title="Focus">
              <FocusToggle
                formId={FORM_ID}
                id="rf-focus"
                enabled={s.focus}
                onChange={(focus) => setS((p) => ({ ...p, focus }))}
                availablePoints={initial.availableFocus}
              />
            </Step>
          </div>

          {problem && <InlineMessage tone="error">{problem}</InlineMessage>}

          <Step n={6} title="Calculate profit">
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={pending}>
                {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Calculator data-icon="inline-start" />}
                {pending ? "Calculating" : "Calculate profit"}
              </Button>
              {!option && <p className="text-sm text-muted-foreground">Choose a resource in step 1 to calculate.</p>}
            </div>
          </Step>
        </form>

        <Disclosure id="advanced-settings" title="Advanced Settings" summary="Selling city, fees, taxes, price source, manual prices">
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Optional. Anything you leave alone uses your saved settings. Changes apply the next time you press Calculate profit.
            </p>
            <AdvancedFields
              formId={FORM_ID}
              idPrefix="rf"
              stationFeeLabel="Refining station fee"
              initial={initial}
              account={account}
              sellCity={sellCity}
              onSellCity={(city) => setS((p) => ({ ...p, sellCity: city, sellChosen: true }))}
              saleMethod={s.saleMethod}
              onSaleMethod={(saleMethod) => setS((p) => ({ ...p, saleMethod }))}
            />
            <p className="text-xs text-muted-foreground">
              Resource return details (the bonus behind the return rate, and what comes back) are in the results under Resource Returns.
            </p>
            {manualPrices}
          </div>
        </Disclosure>
      </CardContent>
    </Card>
  );
}

/** Keeps the tier and enchantment if the resource supports them, otherwise the nearest valid ones. */
function fit(o: RefiningOption, tier: number, enchant: number) {
  const t = o.tiers.find((x) => x.t === tier) ?? o.tiers.find((x) => x.t >= 4) ?? o.tiers[0];
  return { tier: t.t, enchant: Math.min(enchant, t.e) };
}
