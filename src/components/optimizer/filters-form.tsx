import { SlidersHorizontal } from "lucide-react";
import { Disclosure } from "@/components/calculators/disclosure";
import { Field } from "@/components/shared/field";
import { LinkButton } from "@/components/shared/link-button";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ALBION_SERVERS, LIMITS } from "@/config/albion";
import { ENCHANTMENTS, MARKET_LOCATIONS } from "@/config/market";
import { craftingCities } from "@/lib/albion/recipes";
import { refiningLines } from "@/lib/albion/refining";
import { EQUIPMENT_TREE, type CategoryNode } from "@/lib/crafting/equipment-tree";
import { MAX_CRAFTS_LIMIT } from "@/lib/optimizer/filters";
import { AGE_OPTIONS, SORT_OPTIONS, type OptimizerFilters } from "@/lib/optimizer/types";

/** Options of one top-level category: the whole category first, then what is inside it, indented. */
function categoryOptions(node: CategoryNode, depth = 0): React.ReactNode[] {
  const indent = "\u00a0\u00a0".repeat(depth);
  return [
    <option key={node.id} value={node.id}>
      {depth === 0 ? `All ${node.label}` : `${indent}${node.label}`}
    </option>,
    ...(node.children ?? []).flatMap((c) => categoryOptions(c, depth + 1)),
  ];
}

/** Plain GET form: the filters live in the page address, so a view can be bookmarked. */
export function OptimizerFiltersForm({ filters, accountServer }: { filters: OptimizerFilters; accountServer: string }) {
  return (
    <form method="get" action="/focus-optimizer" className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Field label="Crafting or refining" htmlFor="o-activity">
          <NativeSelect id="o-activity" name="activity" defaultValue={filters.activity}>
            <option value="all">Both</option>
            <option value="crafting">Crafting</option>
            <option value="refining">Refining</option>
          </NativeSelect>
        </Field>
        <Field label="Item category" htmlFor="o-group" hint="Crafting only" className="max-sm:col-span-2">
          <NativeSelect id="o-group" name="group" defaultValue={filters.itemGroup}>
            <option value="">All categories</option>
            {EQUIPMENT_TREE.map((top) => (
              <optgroup key={top.id} label={top.label}>
                {categoryOptions(top)}
              </optgroup>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Resource" htmlFor="o-resource" hint="Refining only" className="max-sm:col-span-2">
          <NativeSelect id="o-resource" name="resource" defaultValue={filters.resource}>
            <option value="">All resources</option>
            {refiningLines.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label} to {l.product}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="City" htmlFor="o-city" hint="Where materials are bought and the work is done" className="max-sm:col-span-2">
          <NativeSelect id="o-city" name="city" defaultValue={filters.city}>
            <option value="">My cities from Settings</option>
            <option value="any">Any city</option>
            {craftingCities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Tier" htmlFor="o-tier">
          <NativeSelect id="o-tier" name="tier" defaultValue={filters.tier ?? ""}>
            <option value="">All tiers</option>
            {[3, 4, 5, 6, 7, 8].map((t) => (
              <option key={t} value={t}>
                T{t}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Enchantment" htmlFor="o-ench">
          <NativeSelect id="o-ench" name="ench" defaultValue={filters.enchant ?? ""}>
            <option value="">All enchantments</option>
            {ENCHANTMENTS.map((e) => (
              <option key={e} value={e}>
                .{e}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Available Focus" htmlFor="o-fp" hint="Spent on each opportunity">
          <Input id="o-fp" name="fp" type="number" inputMode="numeric" min={1} max={LIMITS.focusMax} step={1} defaultValue={filters.availableFocus} className="font-mono" required />
        </Field>
        <Field label="Rank by" htmlFor="o-sort">
          <NativeSelect id="o-sort" name="sort" defaultValue={filters.sort}>
            {SORT_OPTIONS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <Disclosure id="more-filters" title="More filters" summary="Server, selling city, prices, how you sell">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Server" htmlFor="o-server" hint={filters.server === accountServer ? "Your account server" : "Not your account server"}>
            <NativeSelect id="o-server" name="server" defaultValue={filters.server}>
              {ALBION_SERVERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Selling city" htmlFor="o-sell" hint="Best city is picked per opportunity">
            <NativeSelect id="o-sell" name="sellCity" defaultValue={filters.sellCity}>
              <option value="">Best selling city</option>
              {MARKET_LOCATIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Profitability" htmlFor="o-profit">
            <NativeSelect id="o-profit" name="profit" defaultValue={filters.profitableOnly ? "profitable" : "all"}>
              <option value="profitable">Profitable only</option>
              <option value="all">Include unprofitable</option>
            </NativeSelect>
          </Field>
          <Field label="Maximum crafts" htmlFor="o-maxq" hint="Cap per opportunity">
            <Input id="o-maxq" name="maxq" type="number" inputMode="numeric" min={1} max={MAX_CRAFTS_LIMIT} step={1} defaultValue={filters.maxCrafts} className="font-mono" />
          </Field>
          <Field label="Oldest price allowed" htmlFor="o-age" hint="Older prices leave an opportunity out">
            <NativeSelect id="o-age" name="age" defaultValue={filters.maxAgeHours === null ? "any" : String(filters.maxAgeHours)}>
              {AGE_OPTIONS.map((a) => (
                <option key={a.label} value={a.hours === null ? "any" : a.hours}>
                  {a.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="How you sell" htmlFor="o-sale" hint="The Black Market only has buy orders">
            <NativeSelect id="o-sale" name="sale" defaultValue={filters.saleMethod}>
              <option value="order">Sell order (lowest sell price)</option>
              <option value="instant">Instant sale (highest buy order)</option>
            </NativeSelect>
          </Field>
          <Field label="Material prices" htmlFor="o-basis">
            <NativeSelect id="o-basis" name="basis" defaultValue={filters.materialBasis}>
              <option value="sell">Buy now (lowest sell order)</option>
              <option value="buy">Buy order (highest buy order)</option>
            </NativeSelect>
          </Field>
        </div>
      </Disclosure>

      <div className="flex flex-wrap gap-2">
        <Button type="submit">
          <SlidersHorizontal data-icon="inline-start" />
          Find opportunities
        </Button>
        <LinkButton href="/focus-optimizer" variant="ghost">
          Reset filters
        </LinkButton>
      </div>
    </form>
  );
}
