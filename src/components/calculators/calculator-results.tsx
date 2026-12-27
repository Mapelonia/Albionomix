import { History } from "lucide-react";
import { Disclosure } from "@/components/calculators/disclosure";
import {
  EstimateNotice,
  FocusDetails,
  Line,
  MissingPricesCard,
  RatesTable,
  ScenarioLines,
  StationFeeBody,
  Stat,
  pct,
  qty,
  silver,
} from "@/components/calculators/result-parts";
import { PriceCell } from "@/components/market/price-cell";
import { InlineMessage } from "@/components/shared/inline-message";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AlbionServer } from "@/config/albion";
import { describeItem } from "@/lib/albion/items";
import type { CraftingResult } from "@/lib/crafting/calculate";
import { formatSilver } from "@/lib/format";
import type { PricingMode } from "@/lib/market/pricing";

const signed = (x: number) => `${x > 0 ? "+" : ""}${formatSilver(x)}`;

export type CalculatorResultsProps = {
  result: CraftingResult;
  mode: PricingMode;
  now: number;
  /** The "Get latest market prices" form, rendered by the page. */
  refreshForm: React.ReactNode;
  /** True when the form was filled from the player's last visit instead of the address. */
  restored?: boolean;
  head: { iconId: string; title: string; subtitle: string };
  /** What one unit of the recipe is called: craft or unit. */
  noun: { one: string; many: string; perLabel: string };
  server: AlbionServer;
  materialCity: string;
  sellCity: string;
  productQuality: number;
  materialBasis: "sell" | "buy";
  saleMethod: "order" | "instant";
  stationFee: number;
  availableFocus: number;
  salesTaxPercent: number;
  setupFeePercent: number;
  focusRequested: boolean;
  cityLabel: string;
  noCityBonusNote: string;
  focusExplanation?: string;
  stationNote?: string;
  /** Refining splits material cost into raw and additional materials. */
  costSplit?: { raw: number; additional: number };
  returnsNote: string;
};

/**
 * Results shared by both calculators: four summary cards, then expandable sections for the details.
 * Nothing here calculates; every number comes from the calculation result.
 */
export function CalculatorResults(p: CalculatorResultsProps) {
  const { result, noun } = p;
  const { profit, focus, rates, station } = result;
  const plural = result.crafts === 1 ? noun.one : noun.many;
  const rateNow = focus.enabled && focus.craftsWithFocus > 0 ? rates.withFocus.rate : rates.withoutFocus.rate;
  const grossMaterials = result.materials.reduce((s, m) => s + (m.grossCost ?? 0), 0);

  return (
    <div className="space-y-3">
      {p.restored && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <History aria-hidden="true" className="size-3.5" />
          Showing your last calculation. Use Reset to defaults to start empty.
        </p>
      )}
      <EstimateNotice mode={p.mode} />

      {result.missingPrices.length > 0 && (
        <MissingPricesCard
          result={result}
          server={p.server}
          materialCity={p.materialCity}
          sellCity={p.sellCity}
          productQuality={p.productQuality}
          refreshForm={p.refreshForm}
        />
      )}
      {result.unavailable === "no_item_value" && (
        <InlineMessage tone="error" title="Station fee unavailable">
          An ingredient of this recipe has no item value in the game data, so the station fee, and with it the profit, cannot be calculated.
        </InlineMessage>
      )}
      {result.station.feeNotIncluded && (
        <InlineMessage tone="warning" title="Station fee not included">
          The game data has no item value for one of the ingredients, so the station fee cannot be worked out. It is counted as 0 because the station fee rate is 0. With a fee rate above 0 this recipe has no result.
        </InlineMessage>
      )}
      {p.focusRequested && !focus.available && (
        <InlineMessage tone="warning" title="No Focus calculation for this recipe">
          The game data lists no Focus cost for it, so Focus changes nothing here. The results are the same as without Focus.
        </InlineMessage>
      )}

      {profit && (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3">
              <ItemIcon item={p.head.iconId} size={44} />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-semibold">
                  {p.head.title} <span className="font-mono text-sm font-normal text-muted-foreground">· {formatSilver(result.crafts)} {plural}</span>
                </h2>
                <p className="text-xs text-muted-foreground">{p.head.subtitle}</p>
              </div>
              <Badge variant="outline" className="shrink-0 border-primary/40 text-primary">
                Estimate
              </Badge>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <Stat
                label="Estimated Net Profit"
                value={signed(profit.total)}
                tone={profit.total > 0 ? "good" : profit.total < 0 ? "bad" : undefined}
                hint={`${signed(Math.round(profit.perItem * 10) / 10)} per ${noun.one === "craft" ? "item" : "unit"}, after taxes, fees and returns`}
              />
              <Stat
                label="Additional Silver per Focus"
                value={profit.silverPerFocus === null ? "n/a" : signed(Math.round(profit.silverPerFocus * 10) / 10)}
                tone={profit.silverPerFocus === null ? undefined : profit.silverPerFocus > 0 ? "good" : profit.silverPerFocus < 0 ? "bad" : undefined}
                hint={
                  profit.silverPerFocus !== null
                    ? "Extra profit from Focus per Focus Point spent"
                    : !focus.enabled
                      ? "Focus is off"
                      : !focus.available
                        ? "This recipe has no Focus cost"
                        : "No Focus was spent"
                }
              />
              <Stat
                label="Total Focus Required"
                value={focus.enabled && focus.available ? formatSilver(Math.ceil(focus.totalFocus)) : "0"}
                hint={
                  focus.enabled && focus.available
                    ? `${formatSilver(focus.craftsWithFocus)} of ${formatSilver(result.crafts)} ${noun.many} with Focus`
                    : !focus.enabled
                      ? "Focus is off"
                      : "This recipe has no Focus cost"
                }
              />
              <Stat
                label="Effective Material Cost"
                value={silver(profit.plan.effectiveMaterialCost)}
                hint={`${silver(profit.plan.grossMaterialCost)} bought, minus ${silver(profit.plan.returnedValue)} expected back`}
              />
            </div>

            {focus.limitedByFocus && (
              <p className="text-sm text-muted-foreground">
                Your {formatSilver(p.availableFocus)} Focus covers {formatSilver(focus.craftsWithFocus)} of {formatSilver(result.crafts)} {noun.many}. The other{" "}
                {formatSilver(focus.craftsWithoutFocus)} are made without Focus. All of them with Focus would need about{" "}
                {formatSilver(Math.ceil(focus.totalFocusForAll ?? 0))} Focus.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        <Disclosure
          title="Material Breakdown"
          summary={`${result.materials.length} material${result.materials.length === 1 ? "" : "s"} · ${silver(grossMaterials)} before returns`}
        >
          <p className="mb-2 text-sm text-muted-foreground">
            What you buy for {formatSilver(result.crafts)} {plural}. Prices are for {p.materialCity}, {p.materialBasis === "sell" ? "lowest sell order" : "highest buy order"}.
          </p>
          <div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Material</TableHead>
                  <TableHead className="text-right">{noun.perLabel}</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Unit price</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.materials.map((m) => {
                  const d = describeItem(m.id);
                  const tag = m.tag === "raw" ? "Raw material" : m.tag === "add" ? "Additional material" : null;
                  return (
                    <TableRow key={m.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ItemIcon item={m.id} size={32} />
                          <div className="min-w-0">
                            <div className="truncate font-medium">{d.name}</div>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              {tag && <span>{tag}</span>}
                              {!m.returnable && (
                                <Badge variant="outline" className="shrink-0" title="The game never returns this material">
                                  Not returned
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{m.perCraft}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatSilver(m.total)}</TableCell>
                      <TableCell>
                        {m.price ? <PriceCell price={m.price} now={p.now} /> : <span className="block text-right text-xs text-muted-foreground">No price</span>}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{m.grossCost === null ? "n/a" : silver(m.grossCost)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Disclosure>

        <Disclosure title="Resource Returns" summary={`${pct(rateNow)} return rate`}>
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-sm text-muted-foreground">
                {p.returnsNote} Return rate {pct(rateNow)}
                {focus.enabled && focus.craftsWithFocus > 0 && focus.craftsWithoutFocus > 0
                  ? ` with Focus, ${pct(rates.withoutFocus.rate)} without (mixed across your ${noun.many})`
                  : focus.enabled && focus.craftsWithFocus > 0
                    ? " with Focus"
                    : " without Focus"}
                . An average, not a guarantee.
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Material</TableHead>
                    <TableHead className="text-right">Expected back</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.materials.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium">{describeItem(m.id).name}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {m.returnable ? qty(m.returnedQty) : <span className="font-sans text-xs text-muted-foreground">Never returned</span>}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {m.returnable ? (m.returnedValue === null ? "n/a" : silver(m.returnedValue)) : "n/a"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <RatesTable result={result} cityLabel={p.cityLabel} noCityBonusNote={p.noCityBonusNote} />
          </div>
        </Disclosure>

        <Disclosure title="Station Fees" summary={station.total === null ? "Not available" : silver(station.total)}>
          <StationFeeBody result={result} rate={p.stationFee} note={p.stationNote} />
        </Disclosure>

        <Disclosure
          title="Marketplace Taxes"
          summary={profit ? `${silver(profit.plan.salesTax + profit.plan.setupFee)} in taxes and fees` : "Needs prices"}
        >
          {profit ? (
            <>
              <p className="mb-2 text-sm text-muted-foreground">
                Taken from your sales in {p.sellCity}. {p.saleMethod === "order" ? "A sell order pays both the sales tax and the setup fee." : "An instant sale pays the sales tax but no setup fee."}
              </p>
              <dl className="divide-y divide-border">
                <Line label="Selling revenue" value={silver(profit.plan.grossRevenue)} />
                <Line label={`Sales tax (${p.salesTaxPercent}%)`} value={`− ${silver(profit.plan.salesTax)}`} />
                <Line label={`Setup fee (${p.saleMethod === "order" ? `${p.setupFeePercent}%` : "none for instant sales"})`} value={`− ${silver(profit.plan.setupFee)}`} />
                <Line label="Revenue after taxes" value={silver(profit.plan.netRevenue)} strong />
              </dl>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Taxes are shown once every price is known.</p>
          )}
        </Disclosure>

        <Disclosure
          title="Focus vs. No Focus"
          summary={profit && focus.enabled ? `${signed(profit.incrementalFromFocus)} with Focus` : focus.enabled ? "Needs prices" : "Focus is off"}
        >
          {!focus.enabled ? (
            <p className="text-sm text-muted-foreground">
              {p.focusRequested && !focus.available
                ? "This recipe has no Focus cost in the game data, so there is nothing to compare."
                : "Focus is off. Turn it on in the Focus step and calculate again to compare."}
            </p>
          ) : (
            <div className="space-y-4">
              {profit ? (
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <h4 className="mb-1 text-sm font-medium">With your Focus plan</h4>
                    <ScenarioLines s={profit.plan} rawCost={p.costSplit?.raw} additionalCost={p.costSplit?.additional} />
                  </div>
                  <div>
                    <h4 className="mb-1 text-sm font-medium">Without Focus</h4>
                    <ScenarioLines s={profit.baseline} rawCost={p.costSplit?.raw} additionalCost={p.costSplit?.additional} />
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">The comparison needs every price.</p>
              )}
              <FocusDetails result={result} specializationsHref="/specializations" explanation={p.focusExplanation} />
            </div>
          )}
        </Disclosure>
      </div>
    </div>
  );
}
