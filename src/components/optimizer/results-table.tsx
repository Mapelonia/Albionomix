import { AlertTriangle, ArrowRight } from "lucide-react";
import { LinkButton } from "@/components/shared/link-button";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Badge } from "@/components/ui/badge";
import { formatSilver } from "@/lib/format";
import { formatAge, freshnessOf } from "@/lib/market/freshness";
import type { Opportunity, OptimizerFilters } from "@/lib/optimizer/types";
import { cn } from "@/lib/utils";

/** Link to the calculator that reproduces an opportunity, prefilled. */
export function calculatorHref(o: Opportunity, f: Pick<OptimizerFilters, "server" | "availableFocus" | "materialBasis">) {
  const p = new URLSearchParams({
    server: f.server,
    tier: String(o.tier),
    ench: String(o.enchant),
    qty: String(o.crafts),
    sellCity: o.sellCity,
    fp: String(f.availableFocus),
    focus: "1",
    sale: o.saleMethod,
    basis: f.materialBasis,
  });
  if (o.activity === "crafting") {
    p.set("item", o.ref);
    p.set("craftCity", o.craftCity);
    return `/crafting-calculator?${p}`;
  }
  p.set("line", o.ref);
  p.set("refineCity", o.craftCity);
  return `/refining-calculator?${p}`;
}

const num = (x: number, d = 0) => x.toLocaleString("en-US", { maximumFractionDigits: d });

function Metric({ label, value, hint, tone, strong }: { label: string; value: string; hint?: string; tone?: "good" | "bad"; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          "truncate font-mono text-base font-semibold tabular-nums",
          strong && "text-primary",
          tone === "good" && "text-success",
          tone === "bad" && "text-destructive",
        )}
      >
        {value}
      </p>
      {hint && <p className="text-xs break-words text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Freshness({ o, now }: { o: Opportunity; now: number }) {
  if (!o.oldestObservedAt) return <span>Prices: yours only</span>;
  const { state, ageMs } = freshnessOf(o.oldestObservedAt, now);
  return (
    <span
      className={state === "fresh" ? "text-success" : state === "stale" ? "text-destructive" : undefined}
      title={`Oldest price used was observed ${o.oldestObservedAt.toISOString().replace("T", " ").slice(0, 16)} UTC`}
    >
      Oldest price: {formatAge(ageMs ?? 0)}
      {state === "stale" && " (stale)"}
      {o.usesManualPrice && ", includes yours"}
    </span>
  );
}

/**
 * Ranked opportunities, one card each: picture, name, activity, and the three numbers that matter
 * (estimated profit, Focus used, additional silver per Focus), with a button that opens the full
 * calculation. Cards stack on phones and sit in one line on wide screens.
 */
export function OpportunityCards({ rows, filters, now }: { rows: Opportunity[]; filters: OptimizerFilters; now: number }) {
  return (
    <ol className="space-y-2">
      {rows.map((o, i) => {
        const unit = o.activity === "crafting" ? "crafts" : "units";
        return (
          <li key={o.key} className="rounded-lg border border-border bg-card p-3">
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_auto] lg:items-center">
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-5 shrink-0 text-center text-sm text-muted-foreground tabular-nums">{i + 1}</span>
                <ItemIcon item={o.productId} size={44} />
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{o.name}</span>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">
                      T{o.tier}.{o.enchant}
                    </span>
                    {o.checkPrices && (
                      <span title="The revenue is far above the material cost. Check the prices before relying on this." className="shrink-0 text-warning">
                        <AlertTriangle className="size-4" aria-hidden="true" />
                        <span className="sr-only">Check prices</span>
                      </span>
                    )}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                    <Badge variant="outline">{o.activity === "crafting" ? "Crafting" : "Refining"}</Badge>
                    <span>
                      {o.craftCity} to {o.sellCity}
                    </span>
                    <span>
                      {formatSilver(o.crafts)} {unit}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <Metric
                  label="Estimated profit"
                  value={formatSilver(o.netProfit)}
                  hint={`${num(o.profitPerItem, 1)} per item`}
                  tone={o.netProfit > 0 ? "good" : o.netProfit < 0 ? "bad" : undefined}
                />
                <Metric label="Focus consumption" value={formatSilver(Math.ceil(o.focusConsumed))} hint={`${num(o.focusPerCraft, 2)} each`} />
                <Metric label="Additional silver per Focus" value={num(o.silverPerFocus, 2)} hint={`${formatSilver(o.incrementalProfit)} extra in total`} strong />
              </div>

              <LinkButton
                href={calculatorHref(o, filters)}
                variant="outline"
                aria-label={`Open calculation for ${o.name} T${o.tier}.${o.enchant}`}
                className="justify-self-start lg:justify-self-end"
              >
                Open calculation
                <ArrowRight data-icon="inline-end" />
              </LinkButton>
            </div>
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 border-t border-border/60 pt-2 text-xs text-muted-foreground">
              <span>Materials {formatSilver(o.effectiveMaterialCost)}</span>
              <span title={`After tax and fees: ${formatSilver(o.netRevenue)}`}>Revenue {formatSilver(o.grossRevenue)}</span>
              <Freshness o={o} now={now} />
            </p>
          </li>
        );
      })}
    </ol>
  );
}
