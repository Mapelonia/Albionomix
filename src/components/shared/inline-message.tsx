import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  info: { icon: Info, box: "border-border bg-muted/40", icon_: "text-muted-foreground", role: "status" },
  success: { icon: CheckCircle2, box: "border-success/30 bg-success/10", icon_: "text-success", role: "status" },
  warning: { icon: AlertTriangle, box: "border-warning/30 bg-warning/10", icon_: "text-warning", role: "status" },
  error: { icon: XCircle, box: "border-destructive/30 bg-destructive/10", icon_: "text-destructive", role: "alert" },
} as const;

/** Notice or error message with an icon. Errors use role="alert" so screen readers announce them. */
export function InlineMessage({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: keyof typeof TONES;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div role={t.role} className={cn("flex items-start gap-2 rounded-md border px-3 py-2 text-sm", t.box, className)}>
      <Icon aria-hidden="true" className={cn("mt-0.5 size-4 shrink-0", t.icon_)} />
      <div className="min-w-0 space-y-0.5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-muted-foreground [&_a]:text-foreground [&_a]:underline">{children}</div>}
      </div>
    </div>
  );
}
