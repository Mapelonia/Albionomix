import type { ExcludedCounts, MissingPriceRef, Opportunity, OptimizerResult } from "@/lib/optimizer/types";

/**
 * Turns the optimizer's results for crafting and refining into what the dashboard shows. It only
 * picks and merges: every profit, Focus and price number was already produced by the calculation
 * engine, and nothing is recomputed here.
 */
export type DashboardSummary = {
  crafting: Opportunity[];
  refining: Opportunity[];
  bestCrafting: Opportunity | null;
  bestRefining: Opportunity | null;
  /** The opportunity with the highest silver per Focus across both activities. */
  bestOverall: Opportunity | null;
  excluded: ExcludedCounts;
  missing: MissingPriceRef[];
  missingItems: number;
  /** Opportunities counted across both activities before the display limit. */
  totalMatches: number;
  considered: number;
};

const bestBySpf = (rows: Opportunity[]) => rows.reduce<Opportunity | null>((best, o) => (!best || o.silverPerFocus > best.silverPerFocus ? o : best), null);

/**
 * `best` holds the same two runs ranked by silver per Focus. Pass it when the lists are ranked some
 * other way, so "best" always means the highest silver per Focus.
 */
export function summarize(
  crafting: OptimizerResult,
  refining: OptimizerResult,
  listSize: number,
  best?: { crafting: OptimizerResult; refining: OptimizerResult },
): DashboardSummary {
  const sum = (a: ExcludedCounts, b: ExcludedCounts): ExcludedCounts => ({
    unsupported: a.unsupported + b.unsupported,
    invalidFocus: a.invalidFocus + b.invalidFocus,
    focusTooLow: a.focusTooLow + b.focusTooLow,
    missingPrices: a.missingPrices + b.missingPrices,
    stalePrices: a.stalePrices + b.stalePrices,
    noFocusGain: a.noFocusGain + b.noFocusGain,
    notProfitable: a.notProfitable + b.notProfitable,
  });

  const missing = new Map<string, MissingPriceRef>();
  for (const m of [...crafting.missing, ...refining.missing]) missing.set(`${m.itemId}|${m.city}`, m);

  const bestCrafting = bestBySpf((best?.crafting ?? crafting).opportunities);
  const bestRefining = bestBySpf((best?.refining ?? refining).opportunities);
  return {
    crafting: crafting.opportunities.slice(0, listSize),
    refining: refining.opportunities.slice(0, listSize),
    bestCrafting,
    bestRefining,
    bestOverall: bestBySpf([bestCrafting, bestRefining].filter((x): x is Opportunity => x !== null)),
    excluded: sum(crafting.excluded, refining.excluded),
    missing: [...missing.values()],
    missingItems: new Set([...missing.values()].map((m) => m.itemId)).size,
    totalMatches: crafting.totalMatches + refining.totalMatches,
    considered: crafting.considered + refining.considered,
  };
}
