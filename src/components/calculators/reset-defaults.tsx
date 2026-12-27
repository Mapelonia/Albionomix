import { RotateCcw } from "lucide-react";
import { resetCalculatorAction } from "@/actions/calculator";
import { Button } from "@/components/ui/button";
import type { CalculatorKind } from "@/lib/calculators/common";

/**
 * Forgets the remembered calculation and opens the calculator empty. It does not touch
 * specialization levels or manual prices.
 */
export function ResetDefaultsButton({ kind }: { kind: CalculatorKind }) {
  return (
    <form action={resetCalculatorAction}>
      <input type="hidden" name="kind" value={kind} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        title="Clears the remembered choices. Your specializations and manual prices are kept."
      >
        <RotateCcw data-icon="inline-start" />
        Reset to defaults
      </Button>
    </form>
  );
}
