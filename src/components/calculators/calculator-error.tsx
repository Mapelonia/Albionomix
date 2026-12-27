"use client";

import { RotateCw } from "lucide-react";
import { InlineMessage } from "@/components/shared/inline-message";
import { Button } from "@/components/ui/button";

/** Shown when a calculator page fails to load, for example while the database is unreachable. */
export function CalculatorError({ reset, name }: { reset: () => void; name: string }) {
  return (
    <div className="space-y-3">
      <InlineMessage tone="error" title={`The ${name} could not load`}>
        Something went wrong on our side while preparing the page. Nothing was lost: your saved settings and manual prices are unchanged.
        Try again in a moment.
      </InlineMessage>
      <Button type="button" variant="outline" onClick={reset}>
        <RotateCw data-icon="inline-start" />
        Try again
      </Button>
    </div>
  );
}
