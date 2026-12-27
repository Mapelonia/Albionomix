import { FlaskConical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Marks any UI block that renders placeholder data rather than real data. */
export function DemoBadge({
  className,
  children = "Demo data",
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Badge
      variant="outline"
      className={cn("border-primary/40 text-primary", className)}
    >
      <FlaskConical data-icon="inline-start" />
      {children}
    </Badge>
  );
}
