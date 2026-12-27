import { Check } from "lucide-react";
import { ItemIcon } from "@/components/specializations/item-icon";
import { cn } from "@/lib/utils";

/**
 * One piece of equipment drawn at the tier and enchantment the form currently holds. A toggle
 * button: `selected` is announced through aria-pressed.
 */
export function EquipmentItemCard({
  name,
  itemId,
  tier,
  enchant,
  selected,
  caption,
  onSelect,
}: {
  name: string;
  /** Render service id, for example T4_MAIN_SWORD@2. */
  itemId: string;
  tier: number;
  enchant: number;
  selected: boolean;
  /** Small line under the name, for example the category path in search results. */
  caption?: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "relative flex min-w-0 flex-col items-center gap-1 rounded-lg border bg-card p-2 text-center transition-colors hover:border-primary/50 hover:bg-accent/60",
        selected ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border",
      )}
    >
      {selected && (
        <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check aria-hidden="true" className="size-3" />
        </span>
      )}
      <ItemIcon item={itemId} size={56} />
      <span className="line-clamp-2 min-h-[2.5em] w-full text-sm leading-tight font-medium">{name}</span>
      {caption && <span className="w-full truncate text-xs text-muted-foreground">{caption}</span>}
      <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
        T{tier}.{enchant}
        <span className="sr-only">
          , tier {tier}, enchantment {enchant}
        </span>
      </span>
    </button>
  );
}
