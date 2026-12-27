"use client";

import { useState } from "react";
import { Calculator, Loader2 } from "lucide-react";
import { AdvancedFields, type AccountDefaults } from "@/components/calculators/advanced-fields";
import { Disclosure } from "@/components/calculators/disclosure";
import { FocusToggle } from "@/components/calculators/focus-toggle";
import { ResetDefaultsButton } from "@/components/calculators/reset-defaults";
import { Step } from "@/components/calculators/step";
import { useCalculate } from "@/components/calculators/use-calculate";
import { EquipmentPicker } from "@/components/equipment/equipment-picker";
import { Field } from "@/components/shared/field";
import { InlineMessage } from "@/components/shared/inline-message";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ENCHANTMENTS, QUALITIES } from "@/config/market";
import { MAX_CRAFTING_QUANTITY } from "@/lib/calculators/common";
import { resolveSelection } from "@/lib/crafting/selection";
import type { CraftingParams, ItemOption } from "@/lib/crafting/types";

const FORM_ID = "crafting-form";

type FormState = {
  item: string;
  tier: number;
  enchant: number;
  quality: number;
  craftCity: string;
  sellCity: string;
  /** True once the player picks a selling city. Until then selling follows the crafting city. */
  sellChosen: boolean;
  saleMethod: string;
  focus: boolean;
};

/**
 * Guided crafting form: choose an item, set tier, enchantment and quantity, pick the crafting city,
 * choose Focus, calculate. Everything else (selling city, fees, taxes, price source, manual prices)
 * sits under Advanced Settings and starts from the account's saved values, so the basic steps are
 * enough. The form submits through the page address, which holds the whole calculation.
 */
export function CraftingForm({
  options,
  initial,
  craftingCities,
  account,
  manualPrices,
}: {
  options: ItemOption[];
  initial: CraftingParams;
  craftingCities: string[];
  account: AccountDefaults;
  /** Server-rendered manual price editor for the item last calculated. */
  manualPrices: React.ReactNode;
}) {
  const [s, setS] = useState<FormState>(() => {
    // Nothing is chosen until the player picks an item or opens one from the address.
    const chosen = options.find((o) => o.b === initial.item);
    const fit = resolveSelection(chosen, initial.tier, initial.enchant, initial.quality);
    return {
      item: chosen?.b ?? "",
      ...fit,
      craftCity: initial.craftCity,
      sellCity: initial.sellCity,
      sellChosen: initial.sellCity !== initial.craftCity,
      saleMethod: initial.saleMethod,
      focus: initial.focus,
    };
  });
  const { onSubmit, pending, problem } = useCalculate("crafting", MAX_CRAFTING_QUANTITY, { name: "item", message: "Choose an item first." });

  const option = options.find((o) => o.b === s.item);
  const maxEnchant = option?.tiers.find((t) => t.t === s.tier)?.e ?? 0;
  const sellCity = s.sellChosen ? s.sellCity : s.craftCity;

  function setItem(item: string) {
    const o = options.find((x) => x.b === item);
    setS((p) => ({ ...p, item, ...resolveSelection(o, p.tier, p.enchant, p.quality) }));
  }
  function setTier(tier: number) {
    const t = option?.tiers.find((x) => x.t === tier);
    setS((p) => ({ ...p, tier, enchant: Math.min(p.enchant, t?.e ?? 0) }));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Calculate crafting profit</CardTitle>
        <CardDescription>Five quick steps. Fees, taxes and prices start from your saved settings, so you can calculate right away.</CardDescription>
        <CardAction>
          <ResetDefaultsButton kind="crafting" />
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        <form id={FORM_ID} method="get" action="/crafting-calculator" onSubmit={onSubmit} noValidate className="space-y-4">
          <Step n={1} title="Choose an item" hint="Browse the categories or search by name.">
            <EquipmentPicker options={options} value={s.item} tier={s.tier} enchant={s.enchant} onSelect={setItem} />
            <input type="hidden" name="item" value={s.item} />
          </Step>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
            <Step n={2} title="Tier, enchantment and quantity">
              <div className="grid grid-cols-3 gap-2">
                <Field label="Tier" htmlFor="cc-tier">
                  <NativeSelect id="cc-tier" name="tier" value={s.tier} disabled={!option} onChange={(e) => setTier(Number(e.target.value))}>
                    {(option?.tiers ?? [{ t: s.tier, e: 0 }]).map((t) => (
                      <option key={t.t} value={t.t}>
                        T{t.t}
                      </option>
                    ))}
                  </NativeSelect>
                  {!option && <input type="hidden" name="tier" value={s.tier} />}
                </Field>
                <Field label="Enchantment" htmlFor="cc-ench">
                  <NativeSelect id="cc-ench" name="ench" value={s.enchant} onChange={(e) => setS((p) => ({ ...p, enchant: Number(e.target.value) }))}>
                    {ENCHANTMENTS.filter((e) => e <= maxEnchant).map((e) => (
                      <option key={e} value={e}>
                        .{e}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Quantity" htmlFor="cc-qty">
                  <Input
                    id="cc-qty"
                    name="qty"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_CRAFTING_QUANTITY}
                    step={1}
                    defaultValue={initial.quantity}
                    className="font-mono"
                    aria-describedby="cc-qty-hint"
                  />
                </Field>
              </div>
              <p id="cc-qty-hint" className="text-xs text-muted-foreground">
                Quantity is the number of crafts, up to {MAX_CRAFTING_QUANTITY.toLocaleString("en-US")}.
              </p>
            </Step>

            <Step n={3} title="Crafting city">
              <Field label="City" htmlFor="cc-craft" hint="Materials are priced here, and its bonuses apply.">
                <NativeSelect
                  id="cc-craft"
                  name="craftCity"
                  value={s.craftCity}
                  onChange={(e) => setS((p) => ({ ...p, craftCity: e.target.value }))}
                >
                  {craftingCities.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </NativeSelect>
              </Field>
            </Step>

            <Step n={4} title="Focus">
              <FocusToggle
                formId={FORM_ID}
                id="cc-focus"
                enabled={s.focus}
                onChange={(focus) => setS((p) => ({ ...p, focus }))}
                availablePoints={initial.availableFocus}
              />
            </Step>
          </div>

          {problem && <InlineMessage tone="error">{problem}</InlineMessage>}

          <Step n={5} title="Calculate profit">
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={pending}>
                {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Calculator data-icon="inline-start" />}
                {pending ? "Calculating" : "Calculate profit"}
              </Button>
              {!option && <p className="text-sm text-muted-foreground">Choose an item in step 1 to calculate.</p>}
            </div>
          </Step>
        </form>

        <Disclosure
          id="advanced-settings"
          title="Advanced Settings"
          summary="Selling city, fees, taxes, price source, manual prices"
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Optional. Anything you leave alone uses your saved settings. Changes apply the next time you press Calculate profit.
            </p>
            <AdvancedFields
              formId={FORM_ID}
              idPrefix="cc"
              stationFeeLabel={option?.group === "food" ? "Cooking station fee" : option?.group === "potions" ? "Alchemy station fee" : "Crafting station fee"}
              initial={initial}
              account={account}
              sellCity={sellCity}
              onSellCity={(city) => setS((p) => ({ ...p, sellCity: city, sellChosen: true }))}
              saleMethod={s.saleMethod}
              onSaleMethod={(saleMethod) => setS((p) => ({ ...p, saleMethod }))}
            >
              <Field
                label="Quality sold"
                htmlFor="cc-quality"
                hint={option?.q ? "The quality whose market price is used. Crafted quality varies." : "This item only exists in Normal quality."}
                className="sm:col-span-2"
              >
                <NativeSelect
                  id="cc-quality"
                  name="quality"
                  form={FORM_ID}
                  value={option?.q ? s.quality : 1}
                  disabled={!option?.q}
                  onChange={(e) => setS((p) => ({ ...p, quality: Number(e.target.value) }))}
                >
                  {QUALITIES.map((q) => (
                    <option key={q.value} value={q.value}>
                      {q.label}
                    </option>
                  ))}
                </NativeSelect>
                {!option?.q && <input type="hidden" name="quality" form={FORM_ID} value="1" />}
              </Field>
            </AdvancedFields>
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
