import Link from "next/link";
import { ArrowUpRight, Crosshair, Flame, Globe, Hammer, TrendingUp, type LucideIcon } from "lucide-react";
import { calculatorHref } from "@/components/optimizer/results-table";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Card, CardContent } from "@/components/ui/card";
import { ALBION_SERVERS, type AlbionServer } from "@/config/albion";
import { formatSilver } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Opportunity, OptimizerFilters } from "@/lib/optimizer/types";

function Tile({
  icon: Icon,
  image,
  label,
  value,
  hint,
  href,
  className,
}: {
  icon?: LucideIcon;
  /** Item picture shown instead of the icon. */
  image?: string;
  label: string;
  value: string;
  hint?: string;
  href?: string;
  className?: string;
}) {
  const body = (
    <CardContent className="space-y-2">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {image ? (
          <ItemIcon item={image} size={32} />
        ) : (
          Icon && (
            <span className="flex size-8 items-center justify-center rounded-md bg-accent text-primary">
              <Icon className="size-4" aria-hidden="true" />
            </span>
          )
        )}
        <span className="min-w-0 flex-1">{label}</span>
        {href && <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />}
      </div>
      <div className="min-w-0">
        <p className="truncate font-mono text-xl font-semibold tracking-tight tabular-nums" title={value}>
          {value}
        </p>
        {hint && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{hint}</p>}
      </div>
    </CardContent>
  );
  return (
    <Card className={cn(href && "transition-colors hover:ring-primary/50", className)}>
      {href ? (
        <Link href={href} className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {body}
        </Link>
      ) : (
        body
      )}
    </Card>
  );
}

const spf = (o: Opportunity) => `${o.silverPerFocus.toLocaleString("en-US", { maximumFractionDigits: 2 })} silver per Focus`;
const where = (o: Opportunity) => `T${o.tier}.${o.enchant} · ${o.craftCity} → ${o.sellCity}`;

/**
 * The headline numbers of the dashboard: your server and Focus, and the best opportunities. Every
 * figure comes from the optimizer; nothing is computed here. The best opportunities open their
 * calculation directly.
 */
export function FocusOverview({
  server,
  availableFocus,
  bestOverall,
  bestCrafting,
  bestRefining,
  filters,
}: {
  server: AlbionServer;
  availableFocus: number;
  bestOverall: Opportunity | null;
  bestCrafting: Opportunity | null;
  bestRefining: Opportunity | null;
  filters: OptimizerFilters;
}) {
  const serverLabel = ALBION_SERVERS.find((s) => s.value === server)?.label ?? server;
  return (
    <section aria-label="Focus overview" className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-5">
      <Tile icon={Globe} label="Preferred server" value={serverLabel} hint="Change it in Settings" href="/settings" />
      <Tile icon={Crosshair} label="Available Focus" value={formatSilver(availableFocus)} hint="Spent on each opportunity below" href="/settings" />
      <Tile
        icon={TrendingUp}
        className="max-sm:col-span-2"
        label="Estimated silver per Focus"
        value={bestOverall ? bestOverall.silverPerFocus.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "n/a"}
        hint={bestOverall ? `Best of your options: ${bestOverall.name}` : "No opportunity with complete prices yet"}
      />
      <Tile
        icon={Hammer}
        image={bestCrafting?.productId}
        className="max-sm:col-span-2"
        label="Best crafting opportunity"
        value={bestCrafting ? bestCrafting.name : "n/a"}
        hint={bestCrafting ? `${spf(bestCrafting)} · ${where(bestCrafting)}` : "None found for your filters"}
        href={bestCrafting ? calculatorHref(bestCrafting, filters) : "/focus-optimizer?activity=crafting"}
      />
      <Tile
        icon={Flame}
        image={bestRefining?.productId}
        className="max-sm:col-span-2"
        label="Best refining opportunity"
        value={bestRefining ? bestRefining.name : "n/a"}
        hint={bestRefining ? `${spf(bestRefining)} · ${where(bestRefining)}` : "None found for your filters"}
        href={bestRefining ? calculatorHref(bestRefining, filters) : "/focus-optimizer?activity=refining"}
      />
    </section>
  );
}
