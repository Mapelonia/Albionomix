"use client";

import { memo } from "react";
import { Check, Loader2, Minus, Plus, RotateCcw, X } from "lucide-react";
import { ItemIcon } from "@/components/specializations/item-icon";
import type { NodeStatus } from "@/components/specializations/use-specialization-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { nodeImageId } from "@/lib/albion/specializations/tree";
import type { UiNode } from "@/lib/albion/specializations/types";
import { cn } from "@/lib/utils";

function Status({ status, saved, max }: { status: NodeStatus; saved: number; max: number }) {
  switch (status) {
    case "saving":
      return (
        <span className="flex items-center gap-1 text-primary">
          <Loader2 aria-hidden="true" className="size-3 animate-spin" />
          Saving
        </span>
      );
    case "unsaved":
      return (
        <span className="flex items-center gap-1 text-primary">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
          Unsaved change (saved: {saved})
        </span>
      );
    case "invalid":
      return <span className="text-destructive">Use a whole number from 0 to {max}</span>;
    case "error":
      return <span className="text-destructive">Not saved</span>;
    case "justSaved":
      return (
        <span className="flex items-center gap-1 text-success">
          <Check aria-hidden="true" className="size-3" />
          Saved
        </span>
      );
    default:
      return <span>{saved > 0 ? `Saved: level ${saved}` : "Not set"}</span>;
  }
}

/**
 * One specialization: picture, name, saved level, a box to edit the level, and what state it is in.
 * Plus and minus buttons help on touch screens. Undo returns to the saved level, the cross sets 0.
 */
export const SpecializationCard = memo(function SpecializationCard({
  node,
  value,
  saved,
  status,
  error,
  subtitle,
  caption,
  onOpenCategory,
  onChange,
  onUndo,
}: {
  node: UiNode;
  value: string;
  saved: number;
  status: NodeStatus;
  error: string | null;
  subtitle?: string | null;
  /** Category path, shown in search results. */
  caption?: string;
  onOpenCategory?: () => void;
  onChange: (id: string, value: string) => void;
  onUndo: (id: string) => void;
}) {
  const inputId = `level-${node.id}`;
  const statusId = `${inputId}-status`;
  const numeric = /^\d+$/.test(value.trim()) ? Number(value) : null;
  const changed = status === "unsaved" || status === "invalid" || status === "error";
  const step = (delta: number) => {
    const base = numeric ?? saved;
    onChange(node.id, String(Math.min(node.maxLevel, Math.max(0, base + delta))));
  };
  return (
    <li
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-2.5",
        changed ? "border-primary/60 bg-primary/5" : "border-border",
        (status === "invalid" || status === "error") && "border-destructive/60 bg-destructive/5",
      )}
    >
      <div className="flex items-start gap-2.5">
        <ItemIcon item={nodeImageId(node)} size={40} />
        <div className="min-w-0 flex-1">
          <label htmlFor={inputId} className="block truncate text-sm leading-tight font-medium" title={node.name}>
            {node.name}
          </label>
          {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
          {caption && (
            <p className="truncate text-xs text-muted-foreground">
              {caption}
              {onOpenCategory && (
                <>
                  {" · "}
                  <button type="button" onClick={onOpenCategory} className="underline underline-offset-2 hover:text-foreground">
                    Open category
                  </button>
                </>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button type="button" variant="outline" size="icon-sm" aria-label={`Decrease ${node.name}`} onClick={() => step(-1)} disabled={(numeric ?? saved) <= 0}>
          <Minus />
        </Button>
        <Input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={0}
          max={node.maxLevel}
          step={1}
          value={value}
          onChange={(e) => onChange(node.id, e.target.value)}
          aria-invalid={status === "invalid" || status === "error"}
          aria-describedby={statusId}
          className="h-8 w-16 px-1 text-center font-mono max-sm:h-10"
        />
        <Button type="button" variant="outline" size="icon-sm" aria-label={`Increase ${node.name}`} onClick={() => step(1)} disabled={(numeric ?? saved) >= node.maxLevel}>
          <Plus />
        </Button>
        <span className="px-1 text-xs text-muted-foreground tabular-nums">/ {node.maxLevel}</span>
        <div className="ml-auto flex">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Undo changes to ${node.name}`}
            title="Back to the saved level"
            onClick={() => onUndo(node.id)}
            disabled={!changed}
          >
            <RotateCcw />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Set ${node.name} to 0`}
            title="Set to 0"
            onClick={() => onChange(node.id, "0")}
            disabled={numeric === 0}
          >
            <X />
          </Button>
        </div>
      </div>

      <p id={statusId} className="min-h-4 text-xs text-muted-foreground" role={status === "error" || status === "invalid" ? "alert" : undefined}>
        {error ?? <Status status={status} saved={saved} max={node.maxLevel} />}
      </p>
    </li>
  );
});
