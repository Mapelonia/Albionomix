"use client";

import { CalculatorError } from "@/components/calculators/calculator-error";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <CalculatorError name="refining calculator" reset={reset} />;
}
