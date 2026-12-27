"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NavLinks } from "@/components/layout/nav-links";
import { UserCard } from "@/components/layout/user-card";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { allNavigation, isActivePath } from "@/config/navigation";
import { SIDEBAR_COOKIE } from "@/lib/layout";
import { cn } from "@/lib/utils";

type ShellUser = { name: string | null; email: string };

/**
 * Page frame: collapsible sidebar on desktop (lg and up), drawer on smaller screens.
 * The collapsed state is kept in a cookie so the server renders the right width on the next visit.
 * Ctrl+B (Cmd+B on Mac) toggles it.
 */
export function AppShell({
  user,
  defaultCollapsed,
  children,
}: {
  user: ShellUser;
  defaultCollapsed: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const pathname = usePathname();
  const section = allNavigation.find((i) => isActivePath(pathname, i.href))?.title;

  const toggle = useCallback(() => {
    setCollapsed((c) => {
      const next = !c;
      document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
      return next;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b" && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <aside
        aria-label="Sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-150 lg:flex",
          collapsed ? "w-14" : "w-56",
        )}
      >
        <div className={cn("flex h-12 shrink-0 items-center border-b border-sidebar-border", collapsed ? "justify-center" : "px-3")}>
          <Logo href="/dashboard" showWordmark={!collapsed} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          <NavLinks collapsed={collapsed} />
        </div>
        <div className="border-t border-sidebar-border p-2">
          <UserCard user={user} collapsed={collapsed} />
        </div>
      </aside>

      <div className={cn("transition-[padding] duration-150", collapsed ? "lg:pl-14" : "lg:pl-56")}>
        <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur sm:px-4">
          <MobileNav user={user} />
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggle}
                  aria-label={toggleLabel}
                  aria-expanded={!collapsed}
                  className="hidden lg:inline-flex"
                />
              }
            >
              <ToggleIcon />
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {toggleLabel} <span className="text-background/70">Ctrl+B</span>
            </TooltipContent>
          </Tooltip>
          <Logo href="/dashboard" className="lg:hidden" />
          {section && <span className="ml-1 truncate text-sm font-medium text-muted-foreground max-lg:hidden">{section}</span>}
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1600px] space-y-4 p-4 outline-none sm:p-5 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
