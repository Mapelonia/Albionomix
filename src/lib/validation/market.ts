import { z } from "zod";
import { LIMITS, SERVER_VALUES } from "@/config/albion";
import { MARKET_LOCATIONS } from "@/config/market";
import { describeItem, isValidItemId } from "@/lib/albion/items";
import { PRICING_MODES } from "@/lib/market/pricing";
import { integer } from "@/lib/validation/forms";

const server = z.enum(SERVER_VALUES, { error: "Choose a server" });
const city = z.enum(MARKET_LOCATIONS, { error: "Choose a city from the list" });
const itemId = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, "Enter an item ID")
  .max(64, "Item ID is too long")
  .refine(isValidItemId, "Use an item id like T5_METALBAR, T4_BAG or T4_MAIN_SWORD@2");
const quality = integer(1, 5, "Quality");

/** An empty box means "no manual price", so it is optional, but a filled one must be a valid price. */
const optionalPrice = (label: string) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.coerce
      .number({ error: `${label} must be a number` })
      .int(`${label} must be a whole number`)
      .min(1, `${label} must be at least 1`)
      .max(LIMITS.priceMax, `${label} must be at most ${LIMITS.priceMax.toLocaleString("en-US")}`)
      .optional(),
  );

/**
 * Identifies prices: the user comes from the session, the rest from the form. Each
 * (user, server, item, city, quality, buy or sell) is stored once.
 */
export const overrideKeySchema = z.object({ server, itemId, city, quality });

export const manualPricesSchema = overrideKeySchema
  .extend({
    /** "add" ignores empty boxes; "edit" treats an empty box as removing that price. */
    intent: z.enum(["add", "edit"]),
    sellPrice: optionalPrice("Sell price"),
    buyPrice: optionalPrice("Buy price"),
  })
  .superRefine((v, ctx) => {
    // Items that cannot have a quality above Normal are only traded at quality 1.
    const item = describeItem(v.itemId);
    if (item.known && !item.hasQuality && v.quality !== 1) {
      ctx.addIssue({ code: "custom", path: ["quality"], message: `${item.name} only exists in Normal quality` });
    }
    if (v.intent === "add" && v.sellPrice === undefined && v.buyPrice === undefined) {
      ctx.addIssue({ code: "custom", path: ["sellPrice"], message: "Enter a sell price, a buy price, or both" });
    }
  });

export const resetOverrideSchema = overrideKeySchema;
export const resetAllOverridesSchema = z.object({ server });
export const pricingModeSchema = z.object({ pricingMode: z.enum(PRICING_MODES, { error: "Choose a price source" }) });
