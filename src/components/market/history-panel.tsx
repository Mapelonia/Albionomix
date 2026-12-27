import { History } from "lucide-react";
import { refreshMarketHistoryAction } from "@/actions/market-data";
import { ActionForm, FormMessage, SubmitButton } from "@/components/shared/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { MarketHistoryRow } from "@/db/schema";
import { describeItem } from "@/lib/albion/items";
import { formatSilver } from "@/lib/format";
import { formatAge } from "@/lib/market/freshness";
import { qualityLabel } from "@/lib/market/view";

function Sparkline({ points }: { points: MarketHistoryRow[] }) {
  if (points.length < 2) return null;
  const w = 600;
  const h = 120;
  const pad = 6;
  const values = points.map((p) => p.avgPrice);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => pad + (i / (points.length - 1)) * (w - pad * 2);
  const y = (v: number) => h - pad - ((v - min) / span) * (h - pad * 2);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.avgPrice).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Daily average price from ${formatSilver(min)} to ${formatSilver(max)} silver`} className="h-28 w-full text-primary">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function HistoryPanel({
  server,
  itemId,
  city,
  quality,
  points,
  fetchedAt,
  now,
}: {
  server: string;
  itemId: string;
  city: string;
  quality: number;
  points: MarketHistoryRow[];
  fetchedAt: Date | null;
  now: number;
}) {
  const item = describeItem(itemId);
  const latest = points.at(-1);
  return (
    <Card id="history">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="size-4 text-primary" aria-hidden="true" />
          Price history: {item.name} {item.label ? `(T${item.label})` : ""}
        </CardTitle>
        <CardDescription>
          {city} · {qualityLabel(quality)} · daily average sell price. History uses sell orders only, and only days with
          reported sales appear.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ActionForm action={refreshMarketHistoryAction} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="server" value={server} />
          <input type="hidden" name="itemId" value={itemId} />
          <input type="hidden" name="city" value={city} />
          <input type="hidden" name="quality" value={quality} />
          <SubmitButton>{fetchedAt ? "Refresh history" : "Get history"}</SubmitButton>
          <span className="text-xs text-muted-foreground">
            {fetchedAt ? `Retrieved ${formatAge(now - fetchedAt.getTime())}.` : "Not retrieved yet."}
          </span>
          <FormMessage />
        </ActionForm>

        {points.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {fetchedAt ? "The service has no history for this item, city and quality." : "Retrieve history to see it here."}
          </p>
        ) : (
          <>
            <Sparkline points={points} />
            <p className="text-xs text-muted-foreground">
              Latest point: {latest!.bucketAt.toISOString().slice(0, 10)}, {formatSilver(latest!.avgPrice)} silver average.
            </p>
            <div className="max-h-72 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Day (UTC)</TableHead>
                    <TableHead className="text-right">Average price</TableHead>
                    <TableHead className="text-right">Item count</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...points].reverse().map((p) => (
                    <TableRow key={p.bucketAt.toISOString()}>
                      <TableCell>{p.bucketAt.toISOString().slice(0, 10)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatSilver(p.avgPrice)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatSilver(p.itemCount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
