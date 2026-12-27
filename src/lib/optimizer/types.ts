import type { AlbionServer } from "@/config/albion";

/* Light types and constants shared by the optimizer engine, its loader and the UI. */

export type OptimizerActivity = "all" | "crafting" | "refining";
export type OptimizerSort = "spf" | "profit" | "perItem" | "focus";
export type OptimizerSale = "order" | "instant";
export type OptimizerBasis = "sell" | "buy";

export const SORT_OPTIONS: readonly { key: OptimizerSort; label: string }[] = [
  { key: "spf", label: "Silver per Focus" },
  { key: "profit", label: "Total expected profit" },
  { key: "perItem", label: "Profit per item" },
  { key: "focus", label: "Focus consumption (lowest first)" },
];

/** How old a price may be. null means any age. */
export const AGE_OPTIONS: readonly { hours: number | null; label: string }[] = [
  { hours: 2, label: "2 hours" },
  { hours: 6, label: "6 hours" },
  { hours: 24, label: "24 hours" },
  { hours: 72, label: "3 days" },
  { hours: null, label: "Any age" },
];

export type OptimizerFilters = {
  server: AlbionServer;
  activity: OptimizerActivity;
  /** Crafting item category key, or "" for all. */
  itemGroup: string;
  /** Refining resource line key, or "" for all. */
  resource: string;
  tier: number | null;
  enchant: number | null;
  /**
   * Crafting or refining city: "" uses the city saved in Account Settings, "any" tries every city,
   * otherwise one city.
   */
  city: string;
  /** Selling city: "" picks the best one for each opportunity, otherwise one city. */
  sellCity: string;
  profitableOnly: boolean;
  /** Focus Points to spend on each opportunity. */
  availableFocus: number;
  /** Most crafts counted for one opportunity. */
  maxCrafts: number;
  maxAgeHours: number | null;
  sort: OptimizerSort;
  saleMethod: OptimizerSale;
  materialBasis: OptimizerBasis;
  /** Only items or resources whose name or category contains this text. Optional. */
  query?: string;
};

export type OptimizerSettings = {
  mode: "automatic" | "manual" | "hybrid";
  salesTaxPercent: number;
  setupFeePercent: number;
  craftingStationFee: number;
  refiningStationFee: number;
  preferredCraftCity: string;
  preferredRefineCity: string;
  now: number;
};

export type Opportunity = {
  key: string;
  activity: "crafting" | "refining";
  /** Crafting item id (MAIN_SWORD) or refining line key (ore). Used for links. */
  ref: string;
  /** Market id of the product, for the icon. */
  productId: string;
  name: string;
  /** "Metal Bar" style product for refining, "Weapons" style group label for crafting. */
  category: string;
  tier: number;
  enchant: number;
  craftCity: string;
  sellCity: string;
  saleMethod: OptimizerSale;
  /** Crafts (or refined units) the Focus budget covers, all with Focus. */
  crafts: number;
  items: number;
  effectiveMaterialCost: number;
  grossMaterialCost: number;
  grossRevenue: number;
  netRevenue: number;
  stationFee: number;
  focusPerCraft: number;
  focusConsumed: number;
  netProfit: number;
  profitPerItem: number;
  profitWithoutFocus: number;
  incrementalProfit: number;
  silverPerFocus: number;
  /** Oldest market observation among the prices used, or null when only manual prices were used. */
  oldestObservedAt: Date | null;
  usesManualPrice: boolean;
  /** The revenue is far above the material cost. Worth checking the prices before trusting it. */
  checkPrices: boolean;
};

export type ExcludedCounts = {
  /** Recipes the game data cannot price (an ingredient has no item value) or without a Focus cost. */
  unsupported: number;
  invalidFocus: number;
  /** Not enough Focus for a single craft. */
  focusTooLow: number;
  missingPrices: number;
  stalePrices: number;
  noFocusGain: number;
  notProfitable: number;
};

export type MissingPriceRef = { itemId: string; city: string };

export type OptimizerResult = {
  opportunities: Opportunity[];
  /** Matches before the display limit. */
  totalMatches: number;
  /** Candidates (item x tier x enchantment x city) that were looked at. */
  considered: number;
  excluded: ExcludedCounts;
  /** Price lookups that failed, so a fetch can fill them. Capped. */
  missing: MissingPriceRef[];
};
