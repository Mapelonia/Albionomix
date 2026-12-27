import { AlertTriangle, Info } from "lucide-react";
import type { MarketApiState } from "@/db/schema";
import { formatAge } from "@/lib/market/freshness";

/** Explains the current state of the market data service for the selected server. */
export function ApiStatus({ state, now }: { state: MarketApiState | null; now: number }) {
  const blocked = state?.blockedUntil && state.blockedUntil.getTime() > now ? state.blockedUntil : null;
  const failing = (state?.consecutiveFailures ?? 0) > 0 && state?.lastError;

  if (blocked) {
    const secs = Math.ceil((blocked.getTime() - now) / 1000);
    return (
      <div role="status" className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
        <p>
          {state?.blockReason === "rate_limit"
            ? "The market data service is rate limiting requests."
            : "The market data service is not responding."}{" "}
          New prices cannot be requested for about {secs < 90 ? `${secs} seconds` : `${Math.ceil(secs / 60)} minutes`}. Cached prices
          below are still available.
        </p>
      </div>
    );
  }

  if (failing) {
    return (
      <div role="status" className="flex gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <p>
          The last attempt to reach the market data service failed ({state?.lastError}). Cached prices are shown.
        </p>
      </div>
    );
  }

  return (
    <p className="flex items-center gap-2 text-xs text-muted-foreground">
      <Info className="size-3.5" aria-hidden="true" />
      {state?.lastSuccessAt
        ? `Last successful contact with the market data service: ${formatAge(now - state.lastSuccessAt.getTime())}.`
        : "No successful contact with the market data service for this server yet."}
    </p>
  );
}
