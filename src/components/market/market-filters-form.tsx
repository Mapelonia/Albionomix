import { LinkButton } from "@/components/shared/link-button";
import { Search } from "lucide-react";
import { Field } from "@/components/shared/field";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ALBION_SERVERS } from "@/config/albion";
import { ENCHANTMENTS, MARKET_LOCATIONS, QUALITIES, TIERS } from "@/config/market";
import type { MarketFilters } from "@/lib/market/filters";

/** Plain GET form: filters live in the URL, so a view can be bookmarked and shared. */
export function MarketFiltersForm({ filters, accountServer }: { filters: MarketFilters; accountServer: string }) {
  return (
    <form method="get" action="/market-prices" className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Item" htmlFor="m-q" hint="Name or item id, for example Broadsword or T4_BAG@1" className="lg:col-span-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="m-q" name="q" type="search" defaultValue={filters.q} maxLength={60} placeholder="Search items" className="pl-8" />
          </div>
        </Field>
        <Field
          label="Server"
          htmlFor="m-server"
          hint={filters.server === accountServer ? "Your account server" : "Not your account server"}
        >
          <NativeSelect id="m-server" name="server" defaultValue={filters.server}>
            {ALBION_SERVERS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="City" htmlFor="m-city">
          <NativeSelect id="m-city" name="city" defaultValue={filters.city ?? ""}>
            <option value="">All cities</option>
            {MARKET_LOCATIONS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Tier" htmlFor="m-tier">
          <NativeSelect id="m-tier" name="tier" defaultValue={filters.tier ?? ""}>
            <option value="">All tiers</option>
            {TIERS.map((t) => (
              <option key={t} value={t}>
                T{t}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Enchantment" htmlFor="m-ench">
          <NativeSelect id="m-ench" name="enchant" defaultValue={filters.enchant ?? ""}>
            <option value="">All enchantments</option>
            {ENCHANTMENTS.map((e) => (
              <option key={e} value={e}>
                .{e}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Quality" htmlFor="m-quality">
          <NativeSelect id="m-quality" name="quality" defaultValue={filters.quality ?? ""}>
            <option value="">All qualities</option>
            {QUALITIES.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">
          <Search data-icon="inline-start" />
          Search
        </Button>
        <LinkButton href="/market-prices" variant="ghost">
          Reset filters
        </LinkButton>
      </div>
    </form>
  );
}
