import { formatSilver } from "@/lib/format";
import { formatAge, freshnessOf, type FreshnessState } from "@/lib/market/freshness";
import type { ResolvedPrice } from "@/lib/market/pricing";
import { cn } from "@/lib/utils";

const stateStyle: Record<FreshnessState, string> = {
  none: "text-muted-foreground",
  fresh: "text-success",
  aging: "text-muted-foreground",
  stale: "text-destructive",
};

const utc = (d: Date) => `${d.toISOString().replace("T", " ").slice(0, 16)} UTC`;

function SourceBadge({ source }: { source: ResolvedPrice["source"] }) {
  if (source === "none") return null;
  return (
    <span
      className={cn(
        "rounded px-1 py-px text-xs font-medium uppercase tracking-wide",
        source === "manual" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      {source === "manual" ? "Manual" : "Market"}
    </span>
  );
}

/**
 * One price as the user's calculations see it: the effective price and where it came from,
 * with the market price and the manual price underneath, each with its own timestamp.
 * A missing price is never shown as 0.
 */
export function PriceCell({ price, now }: { price: ResolvedPrice; now: number }) {
  const { automatic: auto, manual } = price;
  const autoFresh = freshnessOf(auto.observedAt, now);

  return (
    <div className="space-y-0.5 text-right">
      <div className="flex items-center justify-end gap-1.5">
        <SourceBadge source={price.source} />
        {price.effective !== null ? (
          <span className="font-mono tabular-nums">{formatSilver(price.effective)}</span>
        ) : (
          <span className="text-xs text-muted-foreground">No price</span>
        )}
      </div>

      {auto.price !== null && auto.observedAt ? (
        <div
          className={cn("text-xs", price.automaticUnused ? "text-muted-foreground/70" : stateStyle[autoFresh.state])}
          title={`Last observed ${utc(auto.observedAt)}`}
        >
          Market <span className="font-mono tabular-nums">{formatSilver(auto.price)}</span> ·{" "}
          <time dateTime={auto.observedAt.toISOString()}>{formatAge(autoFresh.ageMs ?? 0)}</time>
          {autoFresh.state === "stale" && <span className="ml-1 font-medium">· Stale</span>}
          {price.automaticUnused && " · not used"}
        </div>
      ) : (
        <div className="text-xs text-muted-foreground">Market: no order seen</div>
      )}

      {manual && (
        <div className="text-xs text-muted-foreground" title={`Manual price updated ${utc(manual.updatedAt)}`}>
          Yours <span className="font-mono tabular-nums">{formatSilver(manual.price)}</span> ·{" "}
          <time dateTime={manual.updatedAt.toISOString()}>{formatAge(Math.max(0, now - manual.updatedAt.getTime()))}</time>
          {price.manualUnused && " · not used"}
        </div>
      )}
    </div>
  );
}
