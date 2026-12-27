import { z } from "zod";

/** Treat an empty input as missing so required-number errors show instead of silently becoming 0. */
export function numberField(schema: z.ZodType<number>) {
  return z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    schema,
  );
}

export const integer = (min: number, max: number, label = "Value") =>
  numberField(
    z.coerce
      .number({ error: `${label} must be a number` })
      .int(`${label} must be a whole number`)
      .min(min, `${label} must be at least ${min}`)
      .max(max, `${label} must be at most ${max}`),
  );

export const percent = (max: number, label = "Value") =>
  numberField(
    z.coerce
      .number({ error: `${label} must be a number` })
      .min(0, `${label} must be at least 0`)
      .max(max, `${label} must be at most ${max}`)
      .transform((n) => Math.round(n * 100) / 100),
  );

/** HTML checkboxes and switches submit "on" when checked and nothing when unchecked. */
export const checkbox = z.preprocess(
  (v) => v === "on" || v === "true" || v === true,
  z.boolean(),
);

export function formDataToObject(formData: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}
