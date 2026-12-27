"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { NavLinks } from "@/components/layout/nav-links";
import { UserCard } from "@/components/layout/user-card";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

/** Navigation drawer for screens below lg. Closes when a link is chosen. */
export function MobileNav({ user }: { user: { name: string | null; email: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Open navigation" className="lg:hidden" />}>
        <Menu />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 max-w-[85vw] gap-0 bg-sidebar p-0">
        <SheetHeader className="h-12 justify-center border-b border-sidebar-border px-3">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main site navigation</SheetDescription>
          <Logo href="/dashboard" />
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          <NavLinks onNavigate={() => setOpen(false)} />
        </div>
        <div className="border-t border-sidebar-border p-2">
          <UserCard user={user} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
