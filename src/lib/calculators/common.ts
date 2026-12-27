import { z } from "zod";
import { LIMITS } from "@/config/albion";
import { PRICING_MODES, type PricingMode } from "@/lib/market/pricing";

/** Shared by the crafting and refining calculators. Client-safe. */
export type CalculatorKind = "crafting" | "refining" | "animals";

export const CALCULATOR_PATHS: Record<CalculatorKind, string> = {
  crafting: "/crafting-calculator",
  refining: "/refining-calculator",
  animals: "/animal-production",
};

/**
 * Settings that replace the account's defaults for one calculation. Null means "use the account
 * setting", which is what the calculator does unless the player changes it under Advanced Settings.
 */
export type AccountOverrides = {
  pricingMode: PricingMode | null;
  /** Sales tax in percent. */
  salesTax: number | null;
  /** Setup fee in percent. */
  setupFee: number | null;
};

/** Form values the calculators remember between visits. Fees, taxes and Focus Points follow the account instead. */
export const REMEMBERED_KEYS: Record<CalculatorKind, readonly string[]> = {
  crafting: ["item", "tier", "ench", "quality", "qty", "craftCity", "sellCity", "focus", "sale", "basis", "pm"],
  refining: ["line", "tier", "ench", "qty", "refineCity", "sellCity", "focus", "sale", "basis", "pm"],
  animals: ["act", "animal", "tier", "qty", "loc", "sellCity", "feed", "cycles", "focus", "off", "yb", "sale", "basis", "pm"],
};

/** The remembered subset of form values, as short strings. Blank values are dropped. */
export function pickRemembered(kind: CalculatorKind, values: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of REMEMBERED_KEYS[kind]) {
    const v = values[key];
    if (typeof v === "string" && v.trim() !== "" && v.length <= 64) out[key] = v.trim();
  }
  return out;
}

export const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
export const num = (min: number, max: number) => z.preprocess(blank, z.coerce.number().min(min).max(max).optional().catch(undefined));
export const int = (min: number, max: number) => z.preprocess(blank, z.coerce.number().int().min(min).max(max).optional().catch(undefined));
export const pricingModeField = z.preprocess(blank, z.enum(PRICING_MODES).optional().catch(undefined));
export const percentField = num(0, LIMITS.percentMax);

export const first = (input: Record<string, unknown>, key: string) => {
  const v = input[key];
  return Array.isArray(v) ? v[0] : v;
};

type Rule = { key: string; label: string; min: number; max: number; integer?: boolean };

const fmt = (n: number) => n.toLocaleString("en-US");

/**
 * Looks at the raw text of numeric fields and describes the first one that is filled in but not a
 * valid number in range. The parsers fall back to defaults for such values, so this is what lets
 * the page say so instead of silently calculating something else.
 */
export function numericProblem(input: Record<string, unknown>, rules: Rule[]): string | null {
  for (const r of rules) {
    const raw = first(input, r.key);
    if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) continue;
    const n = typeof raw === "string" ? Number(raw) : NaN;
    const range = `between ${fmt(r.min)} and ${fmt(r.max)}`;
    if (!Number.isFinite(n)) return `${r.label} must be a number ${range}.`;
    if (r.integer && !Number.isInteger(n)) return `${r.label} must be a whole number ${range}.`;
    if (n < r.min || n > r.max) return `${r.label} must be ${range}.`;
  }
  return null;
}

/** Rules for the fields both calculators have. */
export const commonNumericRules = (quantityMax: number): Rule[] => [
  { key: "qty", label: "Quantity", min: 1, max: quantityMax, integer: true },
  { key: "fee", label: "Station fee", min: 0, max: LIMITS.stationFeeMax, integer: true },
  { key: "fp", label: "Available Focus Points", min: 0, max: LIMITS.focusMax, integer: true },
  { key: "bonus", label: "Extra production bonus", min: 0, max: 500 },
  { key: "tax", label: "Sales tax", min: 0, max: LIMITS.percentMax },
  { key: "setup", label: "Setup fee", min: 0, max: LIMITS.percentMax },
];

/** Most crafts or refined units one calculation accepts. */
export const MAX_CRAFTING_QUANTITY = 100_000;
export const MAX_REFINING_QUANTITY = 1_000_000;
