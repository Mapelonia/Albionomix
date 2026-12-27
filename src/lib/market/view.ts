import { QUALITIES } from "@/config/market";
import type { MarketPriceRow } from "@/db/schema";
import { describeItem } from "@/lib/albion/items";
import type { PriceCell, PricingMode, ResolvedPrice } from "@/lib/market/pricing";

export type MarketRowView = {
  key: string;
  itemId: string;
  name: string;
  /** "4.2" style tier and enchantment, or null for ids outside the catalog. */
  label: string | null;
  tier: number | null;
  enchant: number;
  /** Null on placeholder rows. */
  city: string | null;
  quality: number | null;
  sell: ResolvedPrice | null;
  buy: ResolvedPrice | null;
  spread: number | null;
  /** When Albionomix last retrieved the market row. Null when it was never retrieved. */
  fetchedAt: Date | null;
  /**
   * priced      at least one price (market or manual) exists
   * no_data     retrieved, but the service has no orders for this item
   * not_fetched never retrieved
   * no_manual   manual mode, and the user set no price for this item
   */
  kind: "priced" | "no_data" | "not_fetched" | "no_manual";
};

export const qualityLabel = (q: number) => QUALITIES.find((x) => x.value === q)?.label ?? `Q${q}`;

function placeholder(itemId: string, kind: MarketRowView["kind"], fetchedAt: Date | null): MarketRowView {
  const d = describeItem(itemId);
  return {
    key: `${itemId}|${kind}`, itemId, name: d.name, label: d.label, tier: d.tier, enchant: d.enchant,
    city: null, quality: null, sell: null, buy: null, spread: null, fetchedAt, kind,
  };
}

/**
 * Builds table rows from priced cells. An item with no cell becomes one placeholder row that
 * says why: never retrieved, no orders seen, or (manual mode) no manual price.
 */
export function buildRows(
  cells: PriceCell[],
  autoRows: MarketPriceRow[],
  requestedIds: string[] | null,
  mode: PricingMode,
): MarketRowView[] {
  const byItem = new Map<string, PriceCell[]>();
  for (const c of cells) {
    const list = byItem.get(c.itemId) ?? [];
    list.push(c);
    byItem.set(c.itemId, list);
  }
  const autoByItem = new Map<string, MarketPriceRow[]>();
  for (const r of autoRows) {
    const list = autoByItem.get(r.itemId) ?? [];
    list.push(r);
    autoByItem.set(r.itemId, list);
  }

  const ids = requestedIds ?? [...byItem.keys()];
  const out: MarketRowView[] = [];
  for (const id of ids) {
    const list = byItem.get(id);
    if (list && list.length > 0) {
      const d = describeItem(id);
      for (const c of list) {
        out.push({
          key: `${c.itemId}|${c.city}|${c.quality}`,
          itemId: c.itemId, name: d.name, label: d.label, tier: d.tier, enchant: d.enchant,
          city: c.city, quality: c.quality, sell: c.sell, buy: c.buy, spread: c.spread,
          fetchedAt: c.fetchedAt, kind: "priced",
        });
      }
      continue;
    }
    const auto = autoByItem.get(id);
    if (!auto || auto.length === 0) out.push(placeholder(id, "not_fetched", null));
    else if (mode === "manual") out.push(placeholder(id, "no_manual", null));
    else out.push(placeholder(id, "no_data", auto.reduce((a, b) => (a.fetchedAt > b.fetchedAt ? a : b)).fetchedAt));
  }

  return out.sort(
    (a, b) =>
      a.name.localeCompare(b.name) ||
      (a.tier ?? 0) - (b.tier ?? 0) ||
      a.enchant - b.enchant ||
      (a.city ?? "").localeCompare(b.city ?? "") ||
      (a.quality ?? 0) - (b.quality ?? 0),
  );
}
