"use client";
import { useState } from "react";
import { Calculator, ChevronRight, Hammer, Loader2 } from "lucide-react";
import { AdvancedFields, type AccountDefaults } from "@/components/calculators/advanced-fields";
import { Disclosure } from "@/components/calculators/disclosure";
import { FocusToggle } from "@/components/calculators/focus-toggle";
import { ResetDefaultsButton } from "@/components/calculators/reset-defaults";
import { Step } from "@/components/calculators/step";
import { useCalculate } from "@/components/calculators/use-calculate";
import { Field } from "@/components/shared/field";
import { InlineMessage } from "@/components/shared/inline-message";
import { LinkButton } from "@/components/shared/link-button";
import { NativeSelect } from "@/components/shared/native-select";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ANIMAL_ACTIVITIES, MAX_ANIMALS, MAX_CYCLES, type AnimalActivity, type AnimalFormOptions, type AnimalParams } from "@/lib/animals/types";
import { cn } from "@/lib/utils";
const FORM_ID = "animal-form";
const CARD =
  "flex w-full items-center gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/5 max-sm:min-h-12";
/** Image of an animal line: its grown animal at a tier it exists in. */
const grownImage = (line: string, tiers: number[]) => `T${tiers.find((t) => t >= 4) ?? tiers[0]}_FARM_${line.toUpperCase()}_GROWN`;
/**
 * Guided form for Animal Production: pick an activity, pick an animal, set how many and where,
 * then calculate. Everything else (selling city, fees, taxes, price source, manual prices) is under
 * Advanced Settings and starts from the account's saved values.
 */
export function AnimalForm({
  options,
  initial,
  account,
  manualPrices,
}: {
  options: AnimalFormOptions;
  initial: AnimalParams;
  account: AccountDefaults;
  manualPrices: React.ReactNode;
}) {
  const [activity, setActivity] = useState<AnimalActivity | null>(initial.line ? initial.activity : null);
  const [line, setLine] = useState(initial.line);
  const [tier, setTier] = useState(initial.tier);
  const [location, setLocation] = useState(initial.location);
  const [sellCity, setSellCity] = useState(initial.sellCity);
  const [sellChosen, setSellChosen] = useState(initial.sellCity !== initial.location);
  const [saleMethod, setSaleMethod] = useState<string>(initial.saleMethod);
  const [focus, setFocus] = useState(initial.focus);
  const { onSubmit, pending, problem } = useCalculate("animals", MAX_ANIMALS, { name: "animal", message: "Choose an animal first." });
  const meta = ANIMAL_ACTIVITIES.find((a) => a.key === activity);
  const raising = activity === "mounts" || activity === "livestock";
  const candidates =
    activity === "butchering"
      ? options.butchering.map((b) => ({ line: b.line, label: b.label, caption: b.animalName, tiers: [b.tier] }))
      : options.lines
          .filter((l) => (activity === "products" ? l.products : l.activity === activity))
          .map((l) => ({ line: l.line, label: l.label, caption: l.tiers.length > 1 ? `T${l.tiers[0].t} to T${l.tiers.at(-1)!.t}` : l.tiers[0].name, tiers: l.tiers.map((t) => t.t) }));
  const chosen = candidates.find((c) => c.line === line);
  const tierList = options.lines.find((l) => l.line === line)?.tiers ?? [];
  const effectiveSell = sellChosen ? sellCity : location;
  function pickActivity(next: AnimalActivity | null) {
    setActivity(next);
    if (next !== activity) setLine("");
  }
  function pickLine(next: string) {
    setLine(next);
    const first = options.lines.find((l) => l.line === next)?.tiers;
    if (first && !first.some((t) => t.t === tier)) setTier(first[0].t);
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Calculate animal production</CardTitle>
        <CardDescription>Choose an activity, then an animal. Prices, fees and taxes start from your saved settings.</CardDescription>
        <CardAction>
          <ResetDefaultsButton kind="animals" />
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        <nav aria-label="Animal production categories">
          <ol className="flex flex-wrap items-center gap-x-0.5 text-sm">
            <li className="px-1.5 py-1 text-muted-foreground">Production</li>
            <li className="flex items-center gap-0.5">
              <ChevronRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
              {activity ? (
                <button type="button" onClick={() => pickActivity(null)} className="rounded-md px-1.5 py-1 text-muted-foreground hover:bg-accent hover:text-foreground max-sm:min-h-9">
                  Animals
                </button>
              ) : (
                <span aria-current="page" className="px-1.5 py-1 font-semibold">
                  Animals
                </span>
              )}
            </li>
            {meta && (
              <li className="flex items-center gap-0.5">
                <ChevronRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
                <span aria-current="page" className="px-1.5 py-1 font-semibold">
                  {meta.label}
                </span>
              </li>
            )}
          </ol>
        </nav>
        {!activity && (
          <Step n={1} title="Choose an activity" hint="What do you want to calculate?">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
              {ANIMAL_ACTIVITIES.map((a) => (
                <button key={a.key} type="button" className={CARD} onClick={() => pickActivity(a.key)}>
                  <ItemIcon item={a.sample} size={40} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{a.label}</span>
                    <span className="block text-xs text-muted-foreground">{a.description}</span>
                  </span>
                </button>
              ))}
              <LinkButton
                href="/crafting-calculator?item=MOUNT_HORSE&tier=5"
                variant="outline"
                className={cn(CARD, "h-auto justify-start whitespace-normal")}
              >
                <ItemIcon item="T5_MOUNT_HORSE" size={40} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-sm font-medium">
                    Mount Preparation <Hammer aria-hidden="true" className="size-3.5" />
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">Craft a mount from a grown animal and leather in the Crafting Calculator.</span>
                </span>
              </LinkButton>
            </div>
          </Step>
        )}
        {activity && (
          <form id={FORM_ID} method="get" action="/animal-production" onSubmit={onSubmit} noValidate className="space-y-4">
            <input type="hidden" name="act" value={activity} />
            <input type="hidden" name="animal" value={line} />
            <Step n={1} title={activity === "butchering" ? "Choose the animal to butcher" : "Choose an animal"}>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {candidates.map((c) => (
                  <button key={c.line} type="button" className={CARD} aria-pressed={c.line === line} onClick={() => pickLine(c.line)}>
                    <ItemIcon item={grownImage(c.line, c.tiers)} size={40} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{c.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{c.caption}</span>
                    </span>
                  </button>
                ))}
              </div>
            </Step>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
              <Step n={2} title={activity === "products" ? "Animals and cycles" : "Tier and quantity"}>
                <div className="grid grid-cols-2 gap-2">
                  {activity !== "butchering" && (
                    <Field label="Tier" htmlFor="ap-tier">
                      <NativeSelect id="ap-tier" name="tier" value={tier} disabled={!line} onChange={(e) => setTier(Number(e.target.value))}>
                        {(tierList.length ? tierList : [{ t: tier, name: "" }]).map((t) => (
                          <option key={t.t} value={t.t}>
                            T{t.t}
                            {t.name ? ` ${t.name}` : ""}
                          </option>
                        ))}
                      </NativeSelect>
                    </Field>
                  )}
                  <Field label={activity === "butchering" ? "Animals to butcher" : "Number of animals"} htmlFor="ap-qty">
                    <Input id="ap-qty" name="qty" type="number" inputMode="numeric" min={1} max={MAX_ANIMALS} step={1} defaultValue={initial.quantity} className="font-mono" />
                  </Field>
                  {activity === "products" && (
                    <Field label="Production cycles" htmlFor="ap-cycles" hint="One cycle is 22 hours" className="col-span-2">
                      <Input id="ap-cycles" name="cycles" type="number" inputMode="numeric" min={1} max={MAX_CYCLES} step={1} defaultValue={initial.cycles} className="font-mono" />
                    </Field>
                  )}
                </div>
                {activity === "butchering" && <p className="text-xs text-muted-foreground">The meat tier follows the animal. One animal is one craft.</p>}
              </Step>
              <Step n={3} title={activity === "butchering" ? "Location" : "Location and feed"}>
                <Field label="Production city" htmlFor="ap-loc" hint="Animals and feed are priced here">
                  <NativeSelect id="ap-loc" name="loc" value={location} onChange={(e) => setLocation(e.target.value)}>
                    {options.cities.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </NativeSelect>
                </Field>
                {activity !== "butchering" && (
                  <Field label="Feed" htmlFor="ap-feed" hint="Every listed plant gives the same nutrition">
                    <NativeSelect id="ap-feed" name="feed" defaultValue={initial.feed}>
                      {options.feed.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                )}
              </Step>
              <Step n={4} title="Focus">
                {activity === "butchering" ? (
                  <FocusToggle formId={FORM_ID} id="ap-focus" enabled={focus} onChange={setFocus} availablePoints={initial.availableFocus} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Focus is not calculated here. The game data states what a pasture Focus action costs but not what it gives, so Albionomix shows no
                    Focus profit for animals.
                  </p>
                )}
              </Step>
            </div>
            {problem && <InlineMessage tone="error">{problem}</InlineMessage>}
            <Step n={5} title="Calculate profit">
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={pending}>
                  {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Calculator data-icon="inline-start" />}
                  {pending ? "Calculating" : "Calculate profit"}
                </Button>
                {!chosen && <p className="text-sm text-muted-foreground">Choose an animal in step 1 to calculate.</p>}
              </div>
            </Step>
          </form>
        )}
        {activity && (
          <Disclosure id="advanced-settings" title="Advanced Settings" summary="Selling city, fees, taxes, price source, manual prices">
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Optional. Anything you leave alone uses your saved settings. Changes apply the next time you press Calculate profit.</p>
              <AdvancedFields
                formId={FORM_ID}
                idPrefix="ap"
                stationFeeLabel="Butchering station fee"
                initial={initial}
                account={account}
                sellCity={effectiveSell}
                onSellCity={(city) => {
                  setSellCity(city);
                  setSellChosen(true);
                }}
                saleMethod={saleMethod}
                onSaleMethod={setSaleMethod}
                cities={options.cities}
              >
                {raising && (
                  <Field label="Count expected offspring" htmlFor="ap-off" hint="Young animals a growing animal may produce, valued at the young-animal price" className="sm:col-span-2">
                    <NativeSelect id="ap-off" name="off" form={FORM_ID} defaultValue={initial.includeOffspring ? "1" : "0"}>
                      <option value="1">Yes</option>
                      <option value="0">No</option>
                    </NativeSelect>
                  </Field>
                )}
                {activity === "products" && (
                  <Field label="Apply the city yield bonus" htmlFor="ap-yb" hint="Adds the bonus the game data lists for this animal in the production city, as extra output. How the game applies it is not documented." className="sm:col-span-2">
                    <NativeSelect id="ap-yb" name="yb" form={FORM_ID} defaultValue={initial.applyYieldBonus ? "1" : "0"}>
                      <option value="0">No</option>
                      <option value="1">Yes</option>
                    </NativeSelect>
                  </Field>
                )}
              </AdvancedFields>
              {manualPrices}
            </div>
          </Disclosure>
        )}
      </CardContent>
    </Card>
  );
}
