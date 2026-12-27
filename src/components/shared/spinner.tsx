import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small spinning indicator. Pair it with text, or pass `label` for a screen reader announcement. */
export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span role={label ? "status" : undefined} className="inline-flex items-center">
      <Loader2 aria-hidden="true" className={cn("size-4 animate-spin text-muted-foreground", className)} />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

/** Loading placeholder for a whole page body. Announces itself once. */
export function PageLoading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded-md bg-muted/60" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-muted/40" />
      </div>
      <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg bg-muted/40" />
        ))}
      </div>
      <div aria-hidden="true" className="h-64 animate-pulse rounded-lg bg-muted/30" />
    </div>
  );
}
