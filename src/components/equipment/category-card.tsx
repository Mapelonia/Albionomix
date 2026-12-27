import { Check } from "lucide-react";
import { ItemIcon } from "@/components/specializations/item-icon";
import { cn } from "@/lib/utils";

/** Compact card that opens a category. Shows a mark when the selected item is inside it. */
export function CategoryCard({
  label,
  sample,
  count,
  containsSelected,
  badge,
  countLabel,
  onOpen,
}: {
  label: string;
  /** Item id used as the picture, for example T4_MAIN_SWORD. */
  sample: string;
  count: number;
  containsSelected: boolean;
  /** Extra mark on the right, for example a count of unsaved changes. */
  badge?: React.ReactNode;
  /** Replaces "N items" under the name. */
  countLabel?: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex min-w-0 items-center gap-2.5 rounded-lg border bg-card p-2 text-left transition-colors hover:border-primary/50 hover:bg-accent/60 max-sm:min-h-14",
        containsSelected ? "border-primary/60 bg-primary/5" : "border-border",
      )}
    >
      <ItemIcon item={sample} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{countLabel ?? `${count} ${count === 1 ? "item" : "items"}`}</span>
      </span>
      {badge}
      {containsSelected && (
        <span className="flex shrink-0 items-center text-primary" title="Your selected item is in this category">
          <Check aria-hidden="true" className="size-4" />
          <span className="sr-only">Contains your selected item</span>
        </span>
      )}
    </button>
  );
}
