import Link from "next/link";
import { LineChart, Pencil } from "lucide-react";
import { PriceCell } from "@/components/market/price-cell";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatSilver } from "@/lib/format";
import { formatAge } from "@/lib/market/freshness";
import { filtersToSearchParams, type MarketFilters } from "@/lib/market/filters";
import { qualityLabel, type MarketRowView } from "@/lib/market/view";

const iconLink =
  "inline-flex size-8 items-center justify-center rounded-md max-sm:size-10 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

export function MarketTable({
  rows,
  filters,
  now,
}: {
  rows: MarketRowView[];
  filters: MarketFilters;
  now: number;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Item</TableHead>
          <TableHead>City</TableHead>
          <TableHead className="hidden sm:table-cell">Quality</TableHead>
          <TableHead className="text-right">Sell price</TableHead>
          <TableHead className="text-right">Buy price</TableHead>
          <TableHead className="hidden text-right xl:table-cell">Spread</TableHead>
          <TableHead className="hidden text-right 2xl:table-cell">Retrieved</TableHead>
          <TableHead className="w-20">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.key}>
            <TableCell>
              <div className="flex items-center gap-3">
                <ItemIcon item={r.itemId} size={36} />
                <div className="min-w-0">
                  <div className="truncate font-medium">{r.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {r.label ? <span className="font-mono">T{r.label}</span> : null}
                    {r.label ? " · " : ""}
                    <span className="font-mono">{r.itemId}</span>
                  </div>
                </div>
              </div>
            </TableCell>

            {r.kind === "priced" && r.sell && r.buy ? (
              <>
                <TableCell>{r.city}</TableCell>
                <TableCell className="hidden sm:table-cell">{qualityLabel(r.quality!)}</TableCell>
                <TableCell>
                  <PriceCell price={r.sell} now={now} />
                </TableCell>
                <TableCell>
                  <PriceCell price={r.buy} now={now} />
                </TableCell>
                <TableCell className="hidden text-right font-mono text-sm tabular-nums xl:table-cell">
                  {r.spread === null ? <span className="text-xs text-muted-foreground">n/a</span> : formatSilver(r.spread)}
                </TableCell>
                <TableCell className="hidden text-right text-xs text-muted-foreground 2xl:table-cell">
                  {r.fetchedAt ? (
                    <span title={`Retrieved ${r.fetchedAt.toISOString().replace("T", " ").slice(0, 16)} UTC`}>
                      {formatAge(now - r.fetchedAt.getTime())}
                    </span>
                  ) : (
                    "Not retrieved"
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-0.5">
                    <Link
                      href={`/market-prices?${filtersToSearchParams(filters, { edit: r.itemId, ecity: r.city!, eq: String(r.quality) })}#manual-prices`}
                      aria-label={`Set your own prices for ${r.name} in ${r.city}, ${qualityLabel(r.quality!)}`}
                      title="Set your own price"
                      className={iconLink}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/market-prices?${filtersToSearchParams(filters, { history: r.itemId, hcity: r.city!, hq: String(r.quality) })}#history`}
                      aria-label={`Price history for ${r.name} in ${r.city}, ${qualityLabel(r.quality!)}`}
                      title="Price history"
                      className={iconLink}
                    >
                      <LineChart className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </TableCell>
              </>
            ) : (
              <TableCell colSpan={7} className="text-sm text-muted-foreground">
                {r.kind === "not_fetched" ? (
                  <Badge variant="outline">Not retrieved yet</Badge>
                ) : r.kind === "no_manual" ? (
                  <>
                    <Badge variant="outline">No manual price</Badge>{" "}
                    <span className="text-xs">Manual mode only uses prices you set. Add one below or change the price source.</span>
                  </>
                ) : (
                  <>
                    <Badge variant="outline">No orders seen</Badge>{" "}
                    <span className="text-xs">
                      The service had no orders for this item{filters.city ? ` in ${filters.city}` : ""} when last checked
                      {r.fetchedAt ? ` (${formatAge(now - r.fetchedAt.getTime())})` : ""}. You can still set your own price.
                    </span>
                  </>
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
