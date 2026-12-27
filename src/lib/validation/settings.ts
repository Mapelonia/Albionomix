import { z } from "zod";
import { ALBION_CITIES, LIMITS, SERVER_VALUES } from "@/config/albion";
import { PRICING_MODES } from "@/lib/market/pricing";
import { checkbox, integer, percent } from "@/lib/validation/forms";

const city = z.enum(ALBION_CITIES, { error: "Choose a city from the list" });

export const settingsSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a display name").max(60, "Use at most 60 characters"),
  characterName: z
    .string()
    .trim()
    .max(40, "Use at most 40 characters")
    .transform((v) => (v === "" ? null : v)),
  server: z.enum(SERVER_VALUES, { error: "Choose a server" }),
  craftingCity: city,
  refiningCity: city,
  focusPoints: integer(0, LIMITS.focusMax, "Focus Points"),
  isPremium: checkbox,
  salesTaxPercent: percent(LIMITS.percentMax, "Sales tax"),
  setupFeePercent: percent(LIMITS.percentMax, "Setup fee"),
  craftingStationFee: integer(0, LIMITS.stationFeeMax, "Crafting station fee"),
  refiningStationFee: integer(0, LIMITS.stationFeeMax, "Refining station fee"),
  prioritizeFocus: checkbox,
  compactTables: checkbox,
  pricingMode: z.enum(PRICING_MODES, { error: "Choose a price source" }),
});
