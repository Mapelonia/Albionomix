"use client";

import { useEffect, useRef } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Expandable section built on the native details element, so it works with the keyboard and screen
 * readers without extra code. Closed by default. A link to `#id` opens it, which lets a message
 * elsewhere on the page send the player to it.
 */
export function Disclosure({
  id,
  title,
  summary,
  defaultOpen = false,
  className,
  children,
}: {
  id?: string;
  title: string;
  /** Short text on the right of the title, shown while closed and open. */
  summary?: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!id) return;
    const openIfTargeted = () => {
      if (window.location.hash === `#${id}` && ref.current) ref.current.open = true;
    };
    openIfTargeted();
    window.addEventListener("hashchange", openIfTargeted);
    return () => window.removeEventListener("hashchange", openIfTargeted);
  }, [id]);

  return (
    <details ref={ref} id={id} open={defaultOpen} className={cn("group rounded-md border border-border bg-card/50 scroll-mt-16", className)}>
      <summary className="flex min-h-10 cursor-pointer list-none flex-wrap items-center gap-x-2 rounded-md px-3 py-2 text-sm font-medium outline-none select-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
        <span>{title}</span>
        {summary && <span className="ml-auto min-w-0 pl-2 text-xs font-normal text-muted-foreground max-sm:ml-6 max-sm:basis-full max-sm:pl-0 sm:truncate">{summary}</span>}
      </summary>
      <div className="border-t border-border p-3">{children}</div>
    </details>
  );
}
