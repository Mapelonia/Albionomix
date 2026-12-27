"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * Stops unsaved edits from being lost by accident. While `count` is above zero:
 * - closing or reloading the tab asks the browser to confirm,
 * - clicking a link inside the app, or submitting a form such as Sign out, opens a dialog first.
 * The browser's back button cannot be intercepted this way.
 */
export function UnsavedGuard({ count }: { count: number }) {
  const router = useRouter();
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const bypass = useRef(false);

  useEffect(() => {
    if (count === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      setPendingLeave(() => () => router.push(`${url.pathname}${url.search}${url.hash}`));
    };
    const onSubmit = (e: SubmitEvent) => {
      if (bypass.current) return;
      const form = e.target as HTMLFormElement | null;
      // Search and filter forms say method="get" and stay on the page. Server action forms do not.
      if (!form || form.getAttribute("method")?.toLowerCase() === "get") return;
      e.preventDefault();
      e.stopPropagation();
      const submitter = e.submitter;
      setPendingLeave(() => () => {
        bypass.current = true;
        form.requestSubmit(submitter);
      });
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    // Capture phase, so this runs before the framework's own link and form handling.
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, [count, router]);

  return (
    <Dialog open={pendingLeave !== null} onOpenChange={(open) => !open && setPendingLeave(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Leave without saving?</DialogTitle>
          <DialogDescription>
            You have {count} unsaved level change{count === 1 ? "" : "s"}. If you leave now, {count === 1 ? "it is" : "they are"} lost.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setPendingLeave(null)}>
            Keep editing
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              const leave = pendingLeave;
              setPendingLeave(null);
              leave?.();
            }}
          >
            Discard and leave
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
