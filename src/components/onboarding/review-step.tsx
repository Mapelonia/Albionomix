import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ALBION_SERVERS, type AlbionServer } from "@/config/albion";
import type { UiNode } from "@/lib/albion/specializations/types";

type Row = { id: string; name: string; level: number };

const rowsOf = (nodes: UiNode[], changes: Record<string, number>): Row[] =>
  Object.entries(changes)
    .map(([id, level]) => ({ id, level, name: nodes.find((n) => n.id === id)?.name ?? id }))
    .sort((a, b) => a.name.localeCompare(b.name));

function Group({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div className="min-w-0 space-y-1">
      <h3 className="text-sm font-semibold">
        {title} <span className="font-normal text-muted-foreground">({rows.length} set)</span>
      </h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">All at 0. You can add them later.</p>
      ) : (
        <ul className="max-h-52 overflow-y-auto rounded-md border border-border bg-muted/20 px-2.5 py-1 text-sm" tabIndex={0} aria-label={`${title} levels`}>
          {rows.map((r) => (
            <li key={r.id} className="flex justify-between gap-3 border-b border-border/50 py-1 last:border-0">
              <span className="truncate">{r.name}</span>
              <span className="font-mono tabular-nums">{r.level}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Last step: everything that will be saved, with a way back to change it. */
export function ReviewStep({
  server,
  craftingNodes,
  refiningNodes,
  crafting,
  refining,
  onEditServer,
  onEditSpecs,
}: {
  server: AlbionServer;
  craftingNodes: UiNode[];
  refiningNodes: UiNode[];
  crafting: Record<string, number>;
  refining: Record<string, number>;
  onEditServer: () => void;
  onEditSpecs: () => void;
}) {
  const serverLabel = ALBION_SERVERS.find((s) => s.value === server)?.label ?? server;
  return (
    <div className="space-y-4">
      <h2 id="onboarding-title" tabIndex={-1} className="text-lg font-semibold outline-none">
        Review and save
      </h2>
      <dl className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Server</dt>
        <dd className="font-medium">{serverLabel}</dd>
        <Button type="button" variant="ghost" size="xs" onClick={onEditServer}>
          Change
        </Button>
      </dl>
      <div className="grid gap-4 md:grid-cols-2">
        <Group title="Crafting specializations" rows={rowsOf(craftingNodes, crafting)} />
        <Group title="Refining specializations" rows={rowsOf(refiningNodes, refining)} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onEditSpecs}>
          Edit specializations
        </Button>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Info aria-hidden="true" className="size-3.5" />
          Anything not listed stays at 0. You can change your specs anytime in the Specializations page.
        </p>
      </div>
    </div>
  );
}
