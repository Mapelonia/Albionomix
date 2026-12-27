import { FieldError } from "@/components/shared/action-form";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Label + control + optional hint, used by all forms. */
export function Field({
  label,
  htmlFor,
  hint,
  name,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  /** Form field name; when set, validation errors from the enclosing ActionForm appear below the control. */
  name?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {name && <FieldError name={name} />}
    </div>
  );
}
