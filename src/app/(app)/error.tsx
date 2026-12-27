"use client";

import { CalculatorError } from "@/components/calculators/calculator-error";

/** Fallback for every page in the app that has no error panel of its own. */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <CalculatorError name="page" reset={reset} />;
}
