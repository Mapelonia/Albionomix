"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { saveCalculatorSelectionAction } from "@/actions/calculator";
import { CALCULATOR_PATHS, commonNumericRules, numericProblem, type CalculatorKind } from "@/lib/calculators/common";

/**
 * Submit handling shared by both calculators. The form still works as a plain GET form without
 * JavaScript. With it, the values are checked first (a clear message instead of a silent fallback),
 * remembered on the account, and then the page address is opened, which holds the whole calculation.
 */
export function useCalculate(kind: CalculatorKind, quantityMax: number, requiredField: { name: string; message: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values: Record<string, string> = {};
    for (const [key, value] of data.entries()) {
      if (typeof value === "string" && value !== "") values[key] = value;
    }
    const found = !values[requiredField.name] ? requiredField.message : numericProblem(values, commonNumericRules(quantityMax));
    setProblem(found);
    if (found) return;
    startTransition(async () => {
      // Remembering is best effort. It must never get in the way of calculating.
      await saveCalculatorSelectionAction(kind, values).catch(() => undefined);
      router.push(`${CALCULATOR_PATHS[kind]}?${new URLSearchParams(values).toString()}`);
    });
  }

  return { onSubmit, pending, problem };
}
