import Link from "next/link";
import { LinkButton } from "@/components/shared/link-button";
import { Pencil, RotateCcw } from "lucide-react";
import { resetAllPriceOverridesAction, resetPriceOverrideAction, saveManualPricesAction } from "@/actions/market";
import { PriceCell } from "@/components/market/price-cell";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import { ConfirmSubmitButton } from "@/components/shared/confirm-submit-button";
import { Field } from "@/components/shared/field";
import { NativeSelect } from "@/components/shared/native-select";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ALBION_SERVERS, LIMITS } from "@/config/albion";
import { MARKET_LOCATIONS, QUALITIES } from "@/config/market";
import type { MarketPriceOverride, MarketPriceRow } from "@/db/schema";
import { describeItem } from "@/lib/albion/items";
import { filtersToSearchParams, type MarketFilters } from "@/lib/market/filters";
import { buildPriceCells, OVERRIDE_GROUPS, overrideGroupFor, type OverrideGroup, type PricingMode } from "@/lib/market/pricing";
import { qualityLabel } from "@/lib/market/view";

export type EditTarget = { itemId: string; city: string; quality: number };

function groupOf(itemId: string): OverrideGroup {
  const d = describeItem(itemId);
  return overrideGroupFor(d.category, d.subcategory);
}

/**
 * Add, edit and remove the user's own prices for one server. Each item shows the market price,
 * the manual price, the effective price and its source side by side.
 */
export function ManualPricesCard({
  filters,
  mode,
  overrides,
  autoRows,
  edit,
  group,
  now,
}: {
  filters: MarketFilters;
  mode: PricingMode;
  /** The user's overrides on the selected server only. */
  overrides: MarketPriceOverride[];
  /** Cached market rows for the overridden items, same server. */
  autoRows: MarketPriceRow[];
  edit: EditTarget | null;
  group: OverrideGroup | null;
  now: number;
}) {
  const server = filters.server;
  const serverLabel = ALBION_SERVERS.find((s) => s.value === server)?.label ?? server;

  const counts: Record<string, number> = { all: 0, raw: 0, refined: 0, equipment: 0, other: 0 };
  const cells = buildPriceCells({ mode, autoRows, overrides, includeAllOverrides: true });
  for (const c of cells) {
    counts.all++;
    counts[groupOf(c.itemId)]++;
  }
  const shown = cells
    .filter((c) => !group || groupOf(c.itemId) === group)
    .sort((a, b) => describeItem(a.itemId).name.localeCompare(describeItem(b.itemId).name) || a.itemId.localeCompare(b.itemId) || a.city.localeCompare(b.city) || a.quality - b.quality);

  const editing = edit
    ? {
        ...edit,
        sell: overrides.find((o) => o.itemId === edit.itemId && o.city === edit.city && o.quality === edit.quality && o.priceType === "sell")?.price,
        buy: overrides.find((o) => o.itemId === edit.itemId && o.city === edit.city && o.quality === edit.quality && o.priceType === "buy")?.price,
      }
    : null;
  const editItem = editing ? describeItem(editing.itemId) : null;

  const listHref = (g: string | null) =>
    `/market-prices?${filtersToSearchParams(filters, g ? { og: g } : {})}#manual-prices`;

  return (
    <Card id="manual-prices">
      <CardHeader>
        <CardTitle>Your manual prices ({serverLabel})</CardTitle>
        <CardDescription>
          Set your own sell or buy price for an item in a city. Only you can see them, and they apply to this server only.
          Market updates never change them. Leave a price empty to use the market price.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ActionForm key={editing ? `${editing.itemId}|${editing.city}|${editing.quality}` : "add"} action={saveManualPricesAction} className="space-y-4">
          <input type="hidden" name="server" value={server} />
          <input type="hidden" name="intent" value={editing ? "edit" : "add"} />
          {editing ? (
            <>
              <input type="hidden" name="itemId" value={editing.itemId} />
              <input type="hidden" name="city" value={editing.city} />
              <input type="hidden" name="quality" value={editing.quality} />
              <div className="flex items-center gap-3 rounded-lg bg-muted/40 p-3">
                <ItemIcon item={editing.itemId} size={40} />
                <div className="text-sm">
                  <p className="font-medium">
                    {editItem!.name} {editItem!.label ? `(T${editItem!.label})` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {editing.city} · {qualityLabel(editing.quality)} · <span className="font-mono">{editing.itemId}</span>
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Item ID" htmlFor="mp-item" name="itemId" hint="For example T5_METALBAR, T4_BAG or T4_MAIN_SWORD@2">
                <Input id="mp-item" name="itemId" maxLength={64} autoCapitalize="characters" defaultValue={filters.q && /^T\d_/i.test(filters.q) ? filters.q : ""} required />
              </Field>
              <Field label="City" htmlFor="mp-city" name="city">
                <NativeSelect id="mp-city" name="city" defaultValue={filters.city ?? "Martlock"}>
                  {MARKET_LOCATIONS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Quality" htmlFor="mp-quality" name="quality">
                <NativeSelect id="mp-quality" name="quality" defaultValue={filters.quality ?? 1}>
                  {QUALITIES.map((q) => (
                    <option key={q.value} value={q.value}>
                      {q.label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Sell price" htmlFor="mp-sell" name="sellPrice" hint="Replaces the lowest sell order. Silver per item.">
              <Input id="mp-sell" name="sellPrice" type="number" inputMode="numeric" min={1} max={LIMITS.priceMax} defaultValue={editing?.sell} className="font-mono" />
            </Field>
            <Field label="Buy price" htmlFor="mp-buy" name="buyPrice" hint="Replaces the highest buy order. Silver per item.">
              <Input id="mp-buy" name="buyPrice" type="number" inputMode="numeric" min={1} max={LIMITS.priceMax} defaultValue={editing?.buy} className="font-mono" />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton>{editing ? "Save changes" : "Add manual price"}</SubmitButton>
            {editing && (
              <LinkButton href={listHref(group)} variant="ghost">
                Cancel
              </LinkButton>
            )}
            <FormMessage />
          </div>
        </ActionForm>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Item group">
            {[{ key: "", label: "All" }, ...OVERRIDE_GROUPS].map((g) => {
              const active = (group ?? "") === g.key;
              return (
                <LinkButton
                  key={g.key || "all"}
                  href={listHref(g.key || null)}
                  aria-current={active ? "true" : undefined}
                  variant={active ? "default" : "outline"}
                  size="sm"
                >
                  {g.label}
                  <span className="font-mono text-xs opacity-70">{counts[g.key || "all"]}</span>
                </LinkButton>
              );
            })}
          </div>

          {shown.length === 0 ? (
            <p className="text-sm text-muted-foreground">No manual prices{group ? " in this group" : ""} on this server yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead className="hidden sm:table-cell">City · Quality</TableHead>
                  <TableHead className="text-right">Sell price</TableHead>
                  <TableHead className="text-right">Buy price</TableHead>
                  <TableHead className="w-20">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((c) => {
                  const d = describeItem(c.itemId);
                  const hasManual = c.sell.manual || c.buy.manual;
                  return (
                    <TableRow key={`${c.itemId}|${c.city}|${c.quality}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ItemIcon item={c.itemId} size={32} />
                          <div className="min-w-0">
                            <div className="truncate font-medium">{d.name}</div>
                            <div className="truncate font-mono text-xs text-muted-foreground">{c.itemId}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-sm sm:table-cell">
                        {c.city} · {qualityLabel(c.quality)}
                      </TableCell>
                      <TableCell>
                        <PriceCell price={c.sell} now={now} />
                      </TableCell>
                      <TableCell>
                        <PriceCell price={c.buy} now={now} />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-0.5">
                          <Link
                            href={`/market-prices?${filtersToSearchParams(filters, { edit: c.itemId, ecity: c.city, eq: String(c.quality), ...(group ? { og: group } : {}) })}#manual-prices`}
                            aria-label={`Edit manual prices for ${d.name} in ${c.city}`}
                            title="Edit"
                            className="inline-flex size-8 items-center justify-center rounded-md max-sm:size-10 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="size-4" aria-hidden="true" />
                          </Link>
                          {hasManual && (
                            <form action={resetPriceOverrideAction}>
                              <input type="hidden" name="server" value={server} />
                              <input type="hidden" name="itemId" value={c.itemId} />
                              <input type="hidden" name="city" value={c.city} />
                              <input type="hidden" name="quality" value={c.quality} />
                              <Button type="submit" variant="ghost" size="icon-sm" aria-label={`Reset ${d.name} in ${c.city} to automatic prices`} title="Reset to automatic">
                                <RotateCcw />
                              </Button>
                            </form>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {overrides.length > 0 && (
            <form action={resetAllPriceOverridesAction}>
              <input type="hidden" name="server" value={server} />
              <ConfirmSubmitButton message={`Remove all ${overrides.length} manual prices on the ${serverLabel} server and go back to market prices?`} size="sm">
                <RotateCcw data-icon="inline-start" />
                Reset all to automatic
              </ConfirmSubmitButton>
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
