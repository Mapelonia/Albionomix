import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const SETUP_STEPS = ["Server", "Specializations", "Finish"] as const;

/**
 * Compact progress line: Server > Specializations > Finish. Finished steps are buttons, so the
 * player can go back without losing anything. Later steps are only reached with Next.
 */
export function SetupProgress({ current, onGo }: { current: number; onGo: (step: number) => void }) {
  return (
    <nav aria-label="Setup progress">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
        {SETUP_STEPS.map((label, i) => {
          const done = i < current;
          const active = i === current;
          const content = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-xs font-semibold",
                  active ? "bg-primary text-primary-foreground" : done ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3" /> : i + 1}
              </span>
              <span>{label}</span>
              {done && <span className="sr-only"> (completed, go back)</span>}
            </>
          );
          return (
            <li key={label} className="flex items-center gap-1">
              {i > 0 && <ChevronRight aria-hidden="true" className="size-3.5 text-muted-foreground" />}
              {done ? (
                <button
                  type="button"
                  onClick={() => onGo(i)}
                  className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-muted-foreground hover:bg-accent hover:text-foreground max-sm:min-h-9"
                >
                  {content}
                </button>
              ) : (
                <span
                  aria-current={active ? "step" : undefined}
                  className={cn("flex items-center gap-1.5 rounded-md px-1.5 py-1", active ? "font-semibold text-foreground" : "text-muted-foreground")}
                >
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
