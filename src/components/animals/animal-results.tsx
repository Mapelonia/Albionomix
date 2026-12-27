import { History } from "lucide-react";
import { Disclosure } from "@/components/calculators/disclosure";
import { EstimateNotice, Line, Stat, qty, silver } from "@/components/calculators/result-parts";
import { InlineMessage } from "@/components/shared/inline-message";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { describeItem } from "@/lib/albion/items";
import type { AnimalRun } from "@/server/animals/calculate";
import type { AnimalParams } from "@/lib/animals/types";
import { formatSilver } from "@/lib/format";
const signed = (x: number) => `${x > 0 ? "+" : ""}${formatSilver(Math.round(x))}`;
const money = (x: number | null) => (x === null ? "n/a" : silver(Math.round(x)));
const hoursLabel = (h: number) => (h >= 48 ? `${(h / 24).toFixed(1)} days` : `${h.toFixed(1)} hours`);
const tone = (x: number | null) => (x === null || x === 0 ? undefined : x > 0 ? ("good" as const) : ("bad" as const));
function Missing({ run, params, refreshForm }: { run: AnimalRun; params: AnimalParams; refreshForm: React.ReactNode }) {
  const list = run.result.missing;
  if (list.length === 0) return null;
  return (
    <InlineMessage tone="error" title="Profit cannot be calculated yet">
      <p>
        No price is available for the items below, and Albionomix never guesses one. Get the latest market prices, or enter your own under{" "}
        <a href="#advanced-settings">Advanced Settings</a>.
      </p>
      <ul className="mt-1 list-disc pl-4">
        {list.map((m) => (
          <li key={m.id}>
            {describeItem(m.id).name} ({m.role}, {m.role === "Young animal" || m.role === "Feed" || (m.role === "Grown animal" && params.activity === "butchering") ? params.location : params.sellCity})
          </li>
        ))}
      </ul>
      <div className="mt-2">{refreshForm}</div>
    </InlineMessage>
  );
}
/** Results of an animal calculation. Nothing here calculates; every number comes from the result. */
export function AnimalResults({
  run,
  params,
  title,
  iconId,
  refreshForm,
  restored,
}: {
  run: AnimalRun;
  params: AnimalParams;
  title: string;
  iconId: string;
  refreshForm: React.ReactNode;
  restored?: boolean;
}) {
  const where = `${params.location}${params.sellCity === params.location ? "" : `, selling in ${params.sellCity}`}`;
  return (
    <div className="space-y-3">
      {restored && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <History aria-hidden="true" className="size-3.5" />
          Showing your last calculation. Use Reset to defaults to start empty.
        </p>
      )}
      <EstimateNotice mode={run.mode} />
      <Missing run={run} params={params} refreshForm={refreshForm} />
      {run.activity === "butchering" && run.result.unavailable === "no_item_value" && (
        <InlineMessage tone="error" title="Station fee unavailable">
          The game data has no item value for this animal, so the station fee, and with it the profit, cannot be calculated. Set the station fee to 0 to see a result without it.
        </InlineMessage>
      )}
      {run.activity === "butchering" && run.result.feeNotIncluded && (
        <InlineMessage tone="warning" title="Station fee not included">
          The game data has no item value for this animal, so the station fee cannot be worked out. It is counted as 0 because the station fee rate is 0.
        </InlineMessage>
      )}
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <ItemIcon item={iconId} size={44} />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-base font-semibold">
                {title} <span className="font-mono text-sm font-normal text-muted-foreground">· {formatSilver(params.quantity)} animals</span>
              </h2>
              <p className="text-xs text-muted-foreground">{where}</p>
            </div>
            <Badge variant="outline" className="shrink-0 border-primary/40 text-primary">
              Estimate
            </Badge>
          </div>
          {run.activity === "raise" && <RaiseBody run={run} />}
          {run.activity === "products" && <ProductsBody run={run} />}
          {run.activity === "butchering" && <ButcherBody run={run} params={params} />}
        </CardContent>
      </Card>
    </div>
  );
}
function RaiseBody({ run }: { run: Extract<AnimalRun, { activity: "raise" }> }) {
  const r = run.result;
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Estimated Net Profit" value={r.netProfit === null ? "n/a" : signed(r.netProfit)} tone={tone(r.netProfit)} hint="After feed, young animals, taxes and fees" />
        <Stat label="Profit per Animal" value={r.profitPerAnimal === null ? "n/a" : signed(r.profitPerAnimal)} tone={tone(r.profitPerAnimal)} hint={`Per animal over ${hoursLabel(r.growHours)}`} />
        <Stat label="Profit per Animal-Hour" value={r.profitPerAnimalHour === null ? "n/a" : signed(r.profitPerAnimalHour)} tone={tone(r.profitPerAnimalHour)} hint="One animal growing for one hour" />
        <Stat label="Total Cost" value={money(r.totalCost)} hint={`${formatSilver(r.feedItems)} feed items needed`} />
      </div>
      <Disclosure title="Costs and output" summary="Feed, young animals, expected offspring, taxes" defaultOpen>
        <dl className="divide-y divide-border">
          <Line label="Young animals bought" value={money(r.babyCost)} />
          <Line label={`Feed (${formatSilver(r.feedItems)} items)`} value={money(r.feedCost)} />
          <Line label="Grown animals sold" value={money(r.grownRevenue)} />
          <Line label={`Expected offspring (${qty(r.offspringExpected)} young animals)`} value={run.offspringNote ? money(r.offspringValue) : "not counted"} muted={!run.offspringNote} />
          <Line label="Sales tax" value={money(r.salesTax)} />
          <Line label="Setup fee" value={money(r.setupFee)} />
          <Line label="Net profit" value={r.netProfit === null ? "n/a" : signed(r.netProfit)} strong />
        </dl>
      </Disclosure>
      <FocusNote />
    </>
  );
}
function ProductsBody({ run }: { run: Extract<AnimalRun, { activity: "products" }> }) {
  const r = run.result;
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Estimated Net Profit" value={r.netProfit === null ? "n/a" : signed(r.netProfit)} tone={tone(r.netProfit)} hint="After feed, taxes and fees" />
        <Stat label="Profit per Animal" value={r.profitPerAnimal === null ? "n/a" : signed(r.profitPerAnimal)} tone={tone(r.profitPerAnimal)} hint={`Over ${r.cycles} cycle${r.cycles === 1 ? "" : "s"} (${hoursLabel(r.hours)})`} />
        <Stat label="Profit per Animal-Day" value={r.profitPerAnimalDay === null ? "n/a" : signed(r.profitPerAnimalDay)} tone={tone(r.profitPerAnimalDay)} hint="One animal for one day" />
        <Stat label="Expected Output" value={qty(Math.round(r.totalItems * 10) / 10)} hint={`${describeItem(r.productId).name}, ${qty(Math.round(r.perCycle * 100) / 100)} per animal per cycle`} />
      </div>
      <Disclosure title="Costs and output" summary="Feed, product value, taxes" defaultOpen>
        <dl className="divide-y divide-border">
          <Line label={`Feed (${formatSilver(r.feedItems)} items)`} value={money(r.feedCost)} />
          <Line label="Products sold" value={money(r.grossRevenue)} />
          <Line label="Sales tax" value={money(r.salesTax)} />
          <Line label="Setup fee" value={money(r.setupFee)} />
          <Line label="Net profit" value={r.netProfit === null ? "n/a" : signed(r.netProfit)} strong />
        </dl>
        <p className="pt-2 text-xs text-muted-foreground">
          Output is the average of the range in the game data times its chance. Adult animals are assumed to be owned already, so buying them is not counted.
          {run.cityYield > 0 &&
            (run.yieldBonus > 0
              ? ` The city yield bonus of +${Math.round(run.cityYield * 100)}% is applied.`
              : ` The game data lists a +${Math.round(run.cityYield * 100)}% yield bonus for this animal here. It is not applied. Turn it on under Advanced Settings.`)}
        </p>
      </Disclosure>
      <FocusNote />
    </>
  );
}
function ButcherBody({ run, params }: { run: Extract<AnimalRun, { activity: "butchering" }>; params: AnimalParams }) {
  const r = run.result;
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Estimated Net Profit" value={r.netProfit === null ? "n/a" : signed(r.netProfit)} tone={tone(r.netProfit)} hint="After animals, taxes and fees" />
        <Stat label="Profit per Animal" value={r.profitPerAnimal === null ? "n/a" : signed(r.profitPerAnimal)} tone={tone(r.profitPerAnimal)} />
        <Stat
          label="Additional Silver per Focus"
          value={r.silverPerFocus === null ? "n/a" : signed(r.silverPerFocus)}
          tone={tone(r.silverPerFocus)}
          hint={r.craftsWithFocus === 0 ? (params.focus ? "No Focus could be spent" : "Focus is off") : "Extra profit from Focus per Focus Point"}
        />
        <Stat label="Expected Meat" value={qty(Math.round(r.expectedMeat * 10) / 10)} hint={`${describeItem(run.meatId).name}, ${r.baseMeat} per animal before returns`} />
      </div>
      <Disclosure title="Costs, returns and Focus" summary="Return rate, Focus use, taxes" defaultOpen>
        <dl className="divide-y divide-border">
          <Line label="Grown animals bought" value={money(r.animalCost)} />
          <Line label="Station fee" value={money(r.stationFee)} />
          <Line label="Meat sold" value={money(r.grossRevenue)} />
          <Line label="Sales tax" value={money(r.salesTax)} />
          <Line label="Setup fee" value={money(r.setupFee)} />
          <Line label="Net profit" value={r.netProfit === null ? "n/a" : signed(r.netProfit)} strong />
          <Line label={`Return rate without Focus (city bonus ${run.cityBonus}%)`} value={`${(r.withoutFocus.returnRate * 100).toFixed(1)}%`} />
          <Line label="Return rate with Focus" value={`${(r.withFocus.returnRate * 100).toFixed(1)}%`} />
          <Line label="Focus per animal" value={r.focusPerCraft === null ? "n/a" : formatSilver(Math.round(r.focusPerCraft))} />
          <Line label="Animals butchered with Focus" value={`${formatSilver(r.craftsWithFocus)} of ${formatSilver(r.quantity)}`} />
          <Line label="Focus spent" value={formatSilver(Math.round(r.totalFocus))} />
          <Line label="Extra profit from Focus" value={r.incrementalFocusProfit === null ? "n/a" : signed(r.incrementalFocusProfit)} />
        </dl>
        <p className="pt-2 text-xs text-muted-foreground">
          This recipe gives back product instead of materials, so the meat total is estimated as the base amount divided by one minus the return rate. That
          estimate is not confirmed by the game data, and the station fee uses the equipment formula, which is also not confirmed for butchering.
        </p>
      </Disclosure>
    </>
  );
}
function FocusNote() {
  return (
    <p className="text-xs text-muted-foreground">
      No Focus figures are shown for pasture animals. The game data does not state what Focus does there, so Albionomix does not guess.
    </p>
  );
}
