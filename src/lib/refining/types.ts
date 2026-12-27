import type { AlbionServer } from "@/config/albion";
import type { AccountOverrides } from "@/lib/calculators/common";

/* Light types shared with client components. Keep recipe data out of this file. */

export type RefiningOption = {
  /** Resource line key: ore, fiber, hide, wood or stone. */
  key: string;
  label: string;
  /** Refined product, for example "Metal Bar". */
  product: string;
  /** Raw resource id part, for example "ORE". Used for the picture. */
  raw: string;
  /** Supported tiers with the highest enchantment each has a recipe for. */
  tiers: { t: number; e: number }[];
};

export type RefiningParams = {
  server: AlbionServer;
  line: string;
  tier: number;
  enchant: number;
  /** Refined units to make. Each craft makes one. */
  quantity: number;
  refineCity: string;
  sellCity: string;
  stationFee: number;
  focus: boolean;
  availableFocus: number;
  customBonus: number;
  saleMethod: "order" | "instant";
  materialBasis: "sell" | "buy";
} & AccountOverrides;

export type RefiningDefaults = {
  server: AlbionServer;
  refineCity: string;
  stationFee: number;
  availableFocus: number;
};
