import Link from "next/link";
import { AlertTriangle, Info, TrendingDown, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AlbionServer } from "@/config/albion";
import { describeItem } from "@/lib/albion/items";
import { getNode } from "@/lib/albion/specializations/catalog";
import type { CraftingResult, Scenario } from "@/lib/crafting/calculate";
import { formatSilver } from "@/lib/format";
import { filtersToSearchParams, type MarketFilters } from "@/lib/market/filters";
import { MODE_LABELS, type PricingMode } from "@/lib/market/pricing";
import { qualityLabel } from "@/lib/market/view";
import { cn } from "@/lib/utils";

/** Pieces shared by the crafting and refining result pages. */

export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
export const qty = (x: number) => (Number.isInteger(x) ? formatSilver(x) : x.toLocaleString("en-US", { maximumFractionDigits: 1 }));
export const silver = (x: number) => formatSilver(x);

export function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "good" | "bad" }) {
  // Color is never the only signal: a good or bad result also gets an arrow and a screen reader word.
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card p-3",
        tone === "good" && "border-success/40 bg-success/5",
        tone === "bad" && "border-destructive/40 bg-destructive/5",
      )}
    >
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 flex items-center gap-1.5 font-mono text-xl font-semibold tabular-nums", tone === "good" && "text-success", tone === "bad" && "text-destructive")}>
        {tone === "good" && <TrendingUp aria-hidden="true" className="size-4 shrink-0" />}
        {tone === "bad" && <TrendingDown aria-hidden="true" className="size-4 shrink-0" />}
        <span>{value}</span>
        {tone && <span className="sr-only">{tone === "good" ? " (gain)" : " (loss)"}</span>}
      </p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Line({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-2", strong && "font-medium", muted && "text-muted-foreground")}>
      <dt className="text-sm">{label}</dt>
      <dd className={cn("font-mono text-sm tabular-nums", strong && "text-base")}>{value}</dd>
    </div>
  );
}

export function EstimateNotice({ mode }: { mode: PricingMode }) {
  return (
    <div role="note" className="flex gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <p className="text-muted-foreground">
        <Badge variant="outline" className="mr-1.5 border-primary/40 text-primary">
          Estimate
        </Badge>
        Every figure below is an estimate. Resource returns are an expected average (the game rolls them per craft), market prices are
        cached player reports and may be old, and results change when prices change. Price source:{" "}
        <strong className="font-medium text-foreground">{MODE_LABELS[mode].label}</strong>.
      </p>
    </div>
  );
}

export function MissingPricesCard({
  result,
  server,
  materialCity,
  sellCity,
  productQuality,
  refreshForm,
}: {
  result: CraftingResult;
  server: AlbionServer;
  materialCity: string;
  sellCity: string;
  productQuality: number;
  refreshForm: React.ReactNode;
}) {
  const href = (id: string, city: string, quality: number) =>
    `/market-prices?${filtersToSearchParams({ server, city: city as MarketFilters["city"], q: id, tier: null, enchant: null, quality: quality === 1 ? null : quality })}`;
  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="size-4 text-destructive" aria-hidden="true" />
          Profit cannot be calculated yet
        </CardTitle>
        <CardDescription>
          No price is available for the items below, and Albionomix never guesses one. Get the latest market prices, or enter your own under{" "}
          <a href="#advanced-settings" className="underline underline-offset-4 hover:text-foreground">
            Advanced Settings
          </a>
          .
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <ul className="space-y-1 text-sm">
          {result.missingPrices.map((m) => {
            const d = describeItem(m.id);
            const city = m.role === "product" ? sellCity : materialCity;
            const quality = m.role === "product" ? productQuality : 1;
            return (
              <li key={`${m.role}-${m.id}`}>
                <span className="font-medium">{d.name}</span>{" "}
                <span className="text-muted-foreground">
                  ({m.role === "product" ? "product" : "material"}, {city}, {qualityLabel(quality)}) ·{" "}
                </span>
                <Link href={href(m.id, city, quality)} className="underline underline-offset-4 hover:text-foreground">
                  Open in Market Prices
                </Link>
              </li>
            );
          })}
        </ul>
        {refreshForm}
      </CardContent>
    </Card>
  );
}

export function ScenarioLines({ s, rawCost, additionalCost }: { s: Scenario; rawCost?: number; additionalCost?: number }) {
  return (
    <dl className="divide-y divide-border">
      {rawCost !== undefined && <Line label="Raw material cost" value={silver(rawCost)} />}
      {additionalCost !== undefined && <Line label="Additional material cost" value={silver(additionalCost)} />}
      <Line label="Gross material cost" value={silver(s.grossMaterialCost)} />
      <Line label="Returned material value (expected)" value={`− ${silver(s.returnedValue)}`} />
      <Line label="Effective material cost" value={silver(s.effectiveMaterialCost)} strong />
      <Line label="Crafting station fees" value={silver(s.stationFee)} />
      <Line label="Selling revenue" value={silver(s.grossRevenue)} />
      <Line label="Sales tax" value={`− ${silver(s.salesTax)}`} />
      <Line label="Setup fee" value={`− ${silver(s.setupFee)}`} />
      <Line label="Expected net profit" value={silver(s.netProfit)} strong />
    </dl>
  );
}

export function RatesTable({ result, cityLabel, noCityBonusNote }: { result: CraftingResult; cityLabel: string; noCityBonusNote: string }) {
  const { rates } = result;
  return (
    <div>
      <h4 className="mb-1 text-sm font-medium">Production bonus (percentage points)</h4>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead />
            <TableHead className="text-right">No Focus</TableHead>
            <TableHead className="text-right">With Focus</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(
            [
              ["Base city bonus", "base"],
              [cityLabel, "city"],
              ["Focus", "focus"],
              ["Extra bonus (yours)", "custom"],
              ["Total", "total"],
            ] as const
          ).map(([label, key]) => (
            <TableRow key={key} className={key === "total" ? "font-medium" : undefined}>
              <TableCell>{label}</TableCell>
              <TableCell className="text-right font-mono tabular-nums">{rates.withoutFocus.bonus[key]}</TableCell>
              <TableCell className="text-right font-mono tabular-nums">{rates.withFocus.bonus[key]}</TableCell>
            </TableRow>
          ))}
          <TableRow className="font-medium">
            <TableCell>Resource return rate</TableCell>
            <TableCell className="text-right font-mono tabular-nums">{pct(rates.withoutFocus.rate, 2)}</TableCell>
            <TableCell className="text-right font-mono tabular-nums">{pct(rates.withFocus.rate, 2)}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <p className="mt-2 text-xs text-muted-foreground">
        Return rate = bonus ÷ (100 + bonus).
        {rates.withoutFocus.bonus.city === 0 && ` ${noCityBonusNote}`}
      </p>
    </div>
  );
}

export function FocusDetails({
  result,
  specializationsHref,
  explanation,
}: {
  result: CraftingResult;
  specializationsHref: string;
  /** One sentence on how the efficiency is built for this kind of recipe. */
  explanation?: string;
}) {
  const { focus } = result;
  return (
    <div>
      <h4 className="mb-1 text-sm font-medium">Focus</h4>
      {!focus.available ? (
        <p className="text-sm text-muted-foreground">This recipe has no Focus cost in the game data.</p>
      ) : (
        <dl className="divide-y divide-border">
          <Line label="Base Focus per craft" value={formatSilver(focus.basePerCraft!)} />
          <Line label="Focus efficiency" value={formatSilver(focus.efficiencyPoints)} />
          <Line label="Focus per craft" value={focus.perCraft!.toLocaleString("en-US", { maximumFractionDigits: 2 })} strong />
          <Line label="Crafts with Focus" value={focus.enabled ? `${formatSilver(focus.craftsWithFocus)} of ${formatSilver(result.crafts)}` : "Disabled"} />
          <Line label="Total Focus required" value={focus.enabled ? formatSilver(Math.ceil(focus.totalFocus)) : "0"} />
        </dl>
      )}
      {focus.available && (
        <div className="mt-3 space-y-1">
          <p className="text-xs font-medium">Where the efficiency comes from</p>
          {focus.contributions.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              None of your saved levels give this a Focus bonus. Set your levels in the{" "}
              <Link href={specializationsHref} className="underline underline-offset-4 hover:text-foreground">
                Specialization Manager
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-0.5 text-xs text-muted-foreground">
              {[...focus.contributions]
                .sort((a, b) => b.points - a.points)
                .map((c, i) => (
                  <li key={`${c.nodeId}-${i}`} className="flex justify-between gap-3">
                    <span>
                      {getNode(c.nodeId)?.name ?? c.nodeId} · level {c.level}
                      <span className="text-muted-foreground/70">
                        {" "}
                        ({c.perLevel * 100} per level)
                      </span>
                    </span>
                    <span className="font-mono tabular-nums">{formatSilver(c.points)}</span>
                  </li>
                ))}
            </ul>
          )}
          {explanation && <p className="text-xs text-muted-foreground">{explanation}</p>}
          <p className="text-xs text-muted-foreground">Focus per craft = base × 0.5^(efficiency ÷ 10,000).</p>
        </div>
      )}
    </div>
  );
}

export function StationFeeBody({ result, rate, note }: { result: CraftingResult; rate: number; note?: string }) {
  const { station } = result;
  return (
    <div>
        {station.total === null ? (
          <p className="text-sm text-muted-foreground">Not available for this recipe.</p>
        ) : station.feeNotIncluded ? (
          <p className="text-sm text-muted-foreground">
            Not included. The game data has no item value for one of the ingredients, so the fee cannot be worked out. It counts as 0 because the fee rate is 0.
          </p>
        ) : (
          <dl className="divide-y divide-border">
            <Line label="Item value" value={formatSilver(station.itemValue!)} />
            <Line label="Nutrition per item (value × 0.1125)" value={station.nutritionPerItem!.toLocaleString("en-US", { maximumFractionDigits: 2 })} />
            <Line label={`Fee at ${formatSilver(rate)} silver per 100 nutrition`} value={`${station.feePerCraft!.toLocaleString("en-US", { maximumFractionDigits: 2 })} per craft`} />
            <Line label="Total station fee" value={silver(station.total)} strong />
          </dl>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          The fee does not change with Focus or resource returns, and is charged for every craft.
          {note ? ` ${note}` : ""}
        </p>
    </div>
  );
}
