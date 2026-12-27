import { cn } from "@/lib/utils";

/** One numbered step of a calculator. The number is decoration; the heading carries the meaning. */
export function Step({
  n,
  title,
  hint,
  className,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("space-y-2", className)}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
            {n}
          </span>
          {title}
        </h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
