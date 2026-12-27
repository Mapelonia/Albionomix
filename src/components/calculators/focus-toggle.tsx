"use client";

import Link from "next/link";
import { Switch } from "@/components/ui/switch";
import { formatSilver } from "@/lib/format";

/** Focus on or off. Submits focus=1 or focus=0 with the calculator form. */
export function FocusToggle({
  formId,
  id,
  enabled,
  onChange,
  availablePoints,
}: {
  formId: string;
  id: string;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  availablePoints: number;
}) {
  return (
    <div className="space-y-1">
      <div className="flex min-h-9 items-center gap-2.5 max-sm:min-h-10">
        <Switch id={id} checked={enabled} onCheckedChange={onChange} aria-labelledby={`${id}-label`} />
        <label id={`${id}-label`} htmlFor={id} className="cursor-pointer text-sm font-medium select-none">
          Use Focus: {enabled ? "On" : "Off"}
        </label>
        <input type="hidden" name="focus" form={formId} value={enabled ? "1" : "0"} />
      </div>
      <p className="text-xs text-muted-foreground">
        {formatSilver(availablePoints)} Focus Points available. Your saved{" "}
        <Link href="/specializations" className="underline underline-offset-4 hover:text-foreground">
          specializations
        </Link>{" "}
        are used automatically.
      </p>
    </div>
  );
}
