import { ChevronRight } from "lucide-react";
import { ROOT_LABEL, type CategoryNode } from "@/lib/crafting/equipment-tree";
import { cn } from "@/lib/utils";

/**
 * Clickable trail such as Equipment > Armor > Cloth > Robes. Every crumb except the last goes back
 * to that level. The last one is the current level and is not a link.
 */
export function CategoryBreadcrumbs({
  path,
  onNavigate,
  rootLabel = ROOT_LABEL,
  className,
}: {
  /** Nodes from the first level down to the current one. Empty at the root. */
  path: CategoryNode[];
  onNavigate: (id: string) => void;
  /** Name of the first crumb. */
  rootLabel?: string;
  className?: string;
}) {
  const crumbs = [{ id: "", label: rootLabel }, ...path.map((n) => ({ id: n.id, label: n.label }))];
  return (
    <nav aria-label="Equipment categories" className={className}>
      <ol className="flex flex-wrap items-center gap-x-0.5 gap-y-0.5 text-sm">
        {crumbs.map((c, i) => {
          const current = i === crumbs.length - 1;
          return (
            <li key={c.id || "root"} className="flex min-w-0 items-center gap-0.5">
              {i > 0 && <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
              {current ? (
                <span aria-current="page" className="truncate rounded-md px-1.5 py-1 font-semibold text-foreground">
                  {c.label}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate(c.id)}
                  className={cn(
                    "truncate rounded-md px-1.5 py-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground max-sm:min-h-9",
                  )}
                >
                  {c.label}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
