import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Says why a list or panel is empty and what to do next. Compact, not a full-page hero. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-border px-4 py-6 text-center",
        className,
      )}
    >
      {Icon && <Icon aria-hidden="true" className="size-5 text-muted-foreground" />}
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-1.5">{action}</div>}
    </div>
  );
}
