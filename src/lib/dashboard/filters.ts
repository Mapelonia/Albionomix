import { z } from "zod";
import { parseOptimizerFilters } from "@/lib/optimizer/filters";
import { AGE_OPTIONS, SORT_OPTIONS, type OptimizerFilters } from "@/lib/optimizer/types";

export type DashboardView = {
  query: string;
  tier: number | null;
  sort: OptimizerFilters["sort"];
  /** Oldest price allowed, in hours, or null for any age. */
  ageHours: number | null;
};

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const schema = z.object({
  q: z.preprocess((v) => (typeof v === "string" ? v : ""), z.string().trim().max(40)).catch(""),
  tier: z.preprocess(blank, z.coerce.number().int().min(3).max(8).optional().catch(undefined)),
  sort: z.preprocess(blank, z.enum(SORT_OPTIONS.map((s) => s.key) as [string, ...string[]]).optional().catch(undefined)),
  age: z.preprocess(blank, z.enum(AGE_OPTIONS.map((a) => (a.hours === null ? "any" : String(a.hours))) as [string, ...string[]]).optional().catch(undefined)),
});

/**
 * Reads the dashboard's search and filters from the page address. Anything invalid falls back to a
 * default. The rest of the optimizer settings come from the user's Account Settings.
 */
export function parseDashboardView(input: Record<string, unknown>): DashboardView {
  const first = (k: string) => (Array.isArray(input[k]) ? (input[k] as unknown[])[0] : input[k]);
  const r = schema.parse({ q: first("q"), tier: first("tier"), sort: first("sort"), age: first("age") });
  const age = r.age ?? "24";
  return {
    query: r.q,
    tier: r.tier ?? null,
    sort: (r.sort as OptimizerFilters["sort"]) ?? "spf",
    ageHours: age === "any" ? null : Number(age),
  };
}

/**
 * The optimizer filters behind the dashboard: the user's preferred server and Focus, their saved
 * cities, the best selling city, profitable opportunities only, plus the view's search and filters.
 */
export function dashboardFilters(
  view: DashboardView,
  prefs: { server: OptimizerFilters["server"]; focusPoints: number },
): OptimizerFilters {
  const base = parseOptimizerFilters(
    {
      server: prefs.server,
      fp: prefs.focusPoints > 0 ? String(prefs.focusPoints) : "",
      tier: view.tier === null ? "" : String(view.tier),
      sort: view.sort,
      age: view.ageHours === null ? "any" : String(view.ageHours),
    },
    { server: prefs.server, availableFocus: prefs.focusPoints },
  );
  return { ...base, query: view.query };
}

export function dashboardQuery(view: DashboardView, overrides: Partial<{ age: string }> = {}): string {
  const p = new URLSearchParams();
  if (view.query) p.set("q", view.query);
  if (view.tier !== null) p.set("tier", String(view.tier));
  p.set("sort", view.sort);
  p.set("age", overrides.age ?? (view.ageHours === null ? "any" : String(view.ageHours)));
  return p.toString();
}
