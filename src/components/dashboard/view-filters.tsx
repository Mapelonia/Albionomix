import { LinkButton } from "@/components/shared/link-button";
import { Search } from "lucide-react";
import { Field } from "@/components/shared/field";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/calculators/disclosure";
import { Input } from "@/components/ui/input";
import type { DashboardView } from "@/lib/dashboard/filters";
import { AGE_OPTIONS, SORT_OPTIONS } from "@/lib/optimizer/types";

/** Search and filters for the rankings below. A plain GET form, so a view can be bookmarked. */
export function DashboardViewFilters({ view }: { view: DashboardView }) {
  return (
    <Disclosure
      id="dashboard-filters"
      title="Search and filter"
      defaultOpen={Boolean(view.query) || view.tier !== null}
      summary={view.query || view.tier !== null ? `${view.query ? `"${view.query}"` : ""}${view.tier !== null ? ` Tier ${view.tier}` : ""}` : "Item, tier, ranking, price age"}
    >
        <form method="get" action="/dashboard" className="space-y-4" role="search" aria-label="Search and filter opportunities">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Search" htmlFor="d-q" className="sm:col-span-2 lg:col-span-1">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input id="d-q" name="q" type="search" defaultValue={view.query} maxLength={40} placeholder="Item or resource" className="pl-8" />
              </div>
            </Field>
            <Field label="Tier" htmlFor="d-tier">
              <NativeSelect id="d-tier" name="tier" defaultValue={view.tier ?? ""}>
                <option value="">All tiers</option>
                {[3, 4, 5, 6, 7, 8].map((t) => (
                  <option key={t} value={t}>
                    T{t}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Rank by" htmlFor="d-sort">
              <NativeSelect id="d-sort" name="sort" defaultValue={view.sort}>
                {SORT_OPTIONS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Oldest price allowed" htmlFor="d-age">
              <NativeSelect id="d-age" name="age" defaultValue={view.ageHours === null ? "any" : String(view.ageHours)}>
                {AGE_OPTIONS.map((a) => (
                  <option key={a.label} value={a.hours === null ? "any" : a.hours}>
                    {a.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm">
              <Search data-icon="inline-start" />
              Apply
            </Button>
            <LinkButton href="/dashboard" variant="ghost" size="sm">
              Clear
            </LinkButton>
            <p className="text-xs text-muted-foreground">More filters are on the Focus Optimizer page.</p>
          </div>
        </form>
    </Disclosure>
  );
}
