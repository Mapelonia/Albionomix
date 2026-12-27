import { cn } from "@/lib/utils";

/** Placeholder block shown while data loads. Hidden from screen readers; the parent announces loading. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-muted/60", className)} />;
}
