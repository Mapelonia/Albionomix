import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { calculatorHref } from "@/components/optimizer/results-table";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSilver } from "@/lib/format";
import { formatAge, freshnessOf } from "@/lib/market/freshness";
import type { Opportunity, OptimizerFilters } from "@/lib/optimizer/types";
import { cn } from "@/lib/utils";

const num = (x: number, d = 0) => x.toLocaleString("en-US", { maximumFractionDigits: d });

/** A short ranked list. Opens each opportunity in the calculator that reproduces it. */
export function OpportunityList({
  title,
  description,
  rows,
  total,
  filters,
  now,
  seeAllHref,
  empty,
}: {
  title: string;
  description: string;
  rows: Opportunity[];
  total: number;
  filters: OptimizerFilters;
  now: number;
  seeAllHref: string;
  /** Shown when there is nothing to list: explains why and what to do. */
  empty: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Link href={seeAllHref} className="inline-flex min-h-9 shrink-0 items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            See all{total > rows.length ? ` ${formatSilver(total)}` : ""}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <div className="py-4 text-sm text-muted-foreground">{empty}</div>
        ) : (
          <ol className="divide-y divide-border">
            {rows.map((o, i) => {
              const { state, ageMs } = freshnessOf(o.oldestObservedAt, now);
              return (
                <li key={o.key}>
                  <Link
                    href={calculatorHref(o, filters)}
                    className="flex items-center gap-3 rounded-md py-3 transition-colors hover:bg-muted/40 sm:px-2"
                  >
                    <span className="w-4 shrink-0 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                    <ItemIcon item={o.productId} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {o.name} <span className="font-mono text-xs text-muted-foreground">T{o.tier}.{o.enchant}</span>
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {o.craftCity} → {o.sellCity} · {formatSilver(o.crafts)} {o.activity === "crafting" ? "crafts" : "units"} · {formatSilver(Math.ceil(o.focusConsumed))} Focus
                      </p>
                      <p className={cn("text-xs", state === "stale" ? "text-destructive" : state === "fresh" ? "text-success" : "text-muted-foreground")}>
                        {o.oldestObservedAt ? `Oldest price ${formatAge(ageMs ?? 0)}${state === "stale" ? " · Stale" : ""}` : "Your manual prices"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-sm font-semibold text-primary tabular-nums">{num(o.silverPerFocus, 2)}</p>
                      <p className="text-xs text-muted-foreground">per Focus</p>
                      <p className="font-mono text-xs tabular-nums">{formatSilver(o.netProfit)} profit</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
