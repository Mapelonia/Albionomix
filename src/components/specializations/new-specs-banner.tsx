"use client";
import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { dismissSpecsNoticeAction } from "@/actions/specializations";
import { LinkButton } from "@/components/shared/link-button";
import { Button } from "@/components/ui/button";
import { SPECS_NOTICE_TEXT } from "@/lib/albion/specializations/version";
export function NewSpecsBanner({ link }: { link: boolean }) {
  const [hidden, setHidden] = useState(false);
  const [pending, start] = useTransition();
  if (hidden) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
      <Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary" />
      <p className="min-w-0 flex-1">{SPECS_NOTICE_TEXT} Food, potion and animal breeding specializations were added.</p>
      {link && (
        <LinkButton href="/specializations" size="sm" variant="default">
          Update specs
        </LinkButton>
      )}
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await dismissSpecsNoticeAction().catch(() => ({ ok: false }));
            if (r.ok) setHidden(true);
          })
        }
      >
        Dismiss
      </Button>
    </div>
  );
}