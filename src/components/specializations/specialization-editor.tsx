"use client";

import { useMemo, useState } from "react";
import { Loader2, Save, Search, SearchX, Undo2, X } from "lucide-react";
import { CategoryBreadcrumbs } from "@/components/equipment/category-breadcrumbs";
import { CategoryCard } from "@/components/equipment/category-card";
import { EmptyState } from "@/components/shared/empty-state";
import { SpecializationCard } from "@/components/specializations/specialization-card";
import type { SpecializationState } from "@/components/specializations/use-specialization-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SPEC_ROOT_LABEL, SPEC_TREES, leafOfNode } from "@/lib/albion/specializations/tree";
import type { UiNode } from "@/lib/albion/specializations/types";
import { isWithin, pathTo, sampleImageId, type CategoryNode } from "@/lib/crafting/equipment-tree";
import { cn } from "@/lib/utils";

type Filter = "all" | "levelled" | "unsaved";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "levelled", label: "Levelled" },
  { key: "unsaved", label: "Unsaved" },
];
const RESULT_LIMIT = 60;
const CATEGORY_GRID = "grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2";
const CARD_GRID = "grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-2";

const unlockText = (n: UiNode) => (n.unlocks.length ? n.unlocks.map((u) => `T${u.tier} at ${u.level}`).join(" · ") : null);

/**
 * Editor for one kind of specialization. Browse by category (crafting uses the equipment
 * categories of the calculators, refining uses the five resources) or search, edit any number of
 * levels, then save them together.
 */
export function SpecializationEditor({
  nodes,
  state,
  showSaveBar = true,
}: {
  nodes: UiNode[];
  state: SpecializationState;
  /** False when something else saves the levels, for example the first-time setup. */
  showSaveBar?: boolean;
}) {
  const { kind } = state;
  const tree = SPEC_TREES[kind];
  const rootLabel = SPEC_ROOT_LABEL[kind];

  const [path, setPath] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [bulk, setBulk] = useState("");

  const byLeaf = useMemo(() => {
    const m = new Map<string, UiNode[]>();
    for (const n of nodes) {
      const leaf = leafOfNode(kind, n);
      if (leaf) m.set(leaf, [...(m.get(leaf) ?? []), n]);
    }
    for (const list of m.values()) {
      // The mastery first, then the rest by tier (refining) or name.
      list.sort((a, b) => Number(b.role === "mastery") - Number(a.role === "mastery") || (a.tier ?? 0) - (b.tier ?? 0) || a.name.localeCompare(b.name));
    }
    return m;
  }, [kind, nodes]);

  const haystack = useMemo(() => {
    const names = new Map(nodes.map((n) => [n.id, n.name]));
    return nodes.map((n) => {
      const leaf = leafOfNode(kind, n) ?? "";
      const labels = pathTo(leaf, tree).map((c) => c.label);
      const parent = n.parentId ? (names.get(n.parentId) ?? "") : "";
      return { node: n, labels, text: `${n.name} ${n.title ?? ""} ${parent} ${labels.join(" ")} ${n.id.replaceAll("_", " ")}`.toLowerCase() };
    });
  }, [kind, nodes, tree]);

  const counts = useMemo(() => {
    const total = new Map<string, number>();
    const levelled = new Map<string, number>();
    for (const n of nodes) {
      const leaf = leafOfNode(kind, n);
      if (!leaf) continue;
      for (const c of pathTo(leaf, tree)) {
        total.set(c.id, (total.get(c.id) ?? 0) + 1);
        if (state.savedLevel(n.id) > 0) levelled.set(c.id, (levelled.get(c.id) ?? 0) + 1);
      }
    }
    return { total, levelled };
    // savedLevel reads the latest saved levels on every render, so recount when the editor renders.
  }, [kind, nodes, tree, state]);

  const unsavedIn = (categoryId: string) =>
    state.dirtyIds.filter((id) => {
      const n = nodes.find((x) => x.id === id);
      const leaf = n ? leafOfNode(kind, n) : null;
      return leaf !== null && isWithin(leaf, categoryId);
    }).length;

  const passes = (n: UiNode) => {
    if (filter === "levelled") return state.savedLevel(n.id) > 0 || state.statusOf(n.id) === "unsaved";
    if (filter === "unsaved") return state.dirtyIds.includes(n.id);
    return true;
  };

  const crumbs = pathTo(path, tree);
  const current = crumbs.at(-1);
  const children: CategoryNode[] | null = current ? (current.children ?? null) : tree;
  const leafNodes = (current && !current.children ? (byLeaf.get(current.id) ?? []) : []).filter(passes);
  const searching = query.trim().length > 0;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hits = searching ? haystack.filter((h) => words.every((w) => h.text.includes(w)) && passes(h.node)) : [];

  const cardFor = (n: UiNode, extra?: { caption?: string; onOpenCategory?: () => void }) => (
    <SpecializationCard
      key={n.id}
      node={n}
      value={state.valueOf(n.id)}
      saved={state.savedLevel(n.id)}
      status={state.statusOf(n.id)}
      error={state.errorOf(n.id)}
      subtitle={kind === "refining" ? (n.unlocks[0] ? `Unlocks T${n.unlocks[0].tier} refining` : null) : n.role === "mastery" ? `Mastery${unlockText(n) ? ` · ${unlockText(n)}` : ""}` : null}
      caption={extra?.caption}
      onOpenCategory={extra?.onOpenCategory}
      onChange={state.setDraft}
      onUndo={state.undo}
    />
  );

  const bulkLevel = /^\d+$/.test(bulk.trim()) ? Number(bulk) : null;
  const label = kind === "crafting" ? "crafting" : "refining";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{kind === "crafting" ? "Crafting" : "Refining"} specializations</CardTitle>
        <CardDescription>
          {kind === "crafting"
            ? "A mastery sets a whole category. Each specialization is one item line inside it. Enter the levels shown on your Destiny Board."
            : "Each node is one resource at one tier. It adds a small Focus bonus to every tier of its resource and a larger one to its own tier."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setQuery("")}
              placeholder={kind === "crafting" ? "Search, e.g. Broadsword or robe" : "Search, e.g. Ore T5"}
              aria-label={`Search ${label} specializations`}
              autoComplete="off"
              spellCheck={false}
              maxLength={60}
              className="pl-8"
            />
          </div>
          <div role="group" aria-label="Show" className="flex gap-1">
            {FILTERS.map((f) => (
              <Button key={f.key} type="button" size="sm" variant={filter === f.key ? "default" : "outline"} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
                {f.label}
              </Button>
            ))}
          </div>
        </div>

        {searching ? (
          <section aria-label="Search results" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p role="status" className="text-sm text-muted-foreground">
                {hits.length === 0 ? "No matches" : hits.length > RESULT_LIMIT ? `Showing the first ${RESULT_LIMIT} of ${hits.length} matches.` : `${hits.length} ${hits.length === 1 ? "match" : "matches"}`}
              </p>
              <Button type="button" variant="ghost" size="sm" onClick={() => setQuery("")}>
                <X data-icon="inline-start" />
                Clear search
              </Button>
            </div>
            {hits.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title={`No specialization matches "${query.trim()}"`}
                description={filter === "all" ? "Check the spelling or try a shorter word." : "Try the All filter, or a shorter word."}
                action={
                  <Button type="button" variant="outline" size="sm" onClick={() => setQuery("")}>
                    Browse categories
                  </Button>
                }
              />
            ) : (
              <ul className={CARD_GRID}>
                {hits.slice(0, RESULT_LIMIT).map((h) =>
                  cardFor(h.node, {
                    caption: h.labels.join(" > "),
                    onOpenCategory: () => {
                      setPath(leafOfNode(kind, h.node) ?? "");
                      setQuery("");
                    },
                  }),
                )}
              </ul>
            )}
          </section>
        ) : (
          <section aria-label="Browse" className="space-y-2">
            <CategoryBreadcrumbs path={crumbs} onNavigate={setPath} rootLabel={rootLabel} />
            {children ? (
              <div className={CATEGORY_GRID}>
                {children.map((c) => {
                  const total = counts.total.get(c.id) ?? 0;
                  const levelled = counts.levelled.get(c.id) ?? 0;
                  const unsaved = unsavedIn(c.id);
                  return (
                    <CategoryCard
                      key={c.id}
                      label={c.label}
                      sample={sampleImageId(c.sample)}
                      count={total}
                      countLabel={`${levelled} of ${total} levelled`}
                      containsSelected={false}
                      badge={
                        unsaved > 0 ? (
                          <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-xs text-primary" title={`${unsaved} unsaved`}>
                            <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
                            {unsaved}
                            <span className="sr-only"> unsaved changes in this category</span>
                          </span>
                        ) : undefined
                      }
                      onOpen={() => setPath(c.id)}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    {leafNodes.length} shown. Use the buttons on a card to step, undo or clear it.
                  </p>
                  <div className="flex items-center gap-1.5">
                    <label htmlFor={`bulk-${kind}`} className="text-xs text-muted-foreground">
                      Set all shown to
                    </label>
                    <Input
                      id={`bulk-${kind}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={100}
                      value={bulk}
                      onChange={(e) => setBulk(e.target.value)}
                      className="h-8 w-16 px-1 text-center font-mono max-sm:h-10"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={bulkLevel === null || leafNodes.length === 0}
                      onClick={() => bulkLevel !== null && state.setMany(leafNodes.map((n) => n.id), bulkLevel)}
                    >
                      Apply
                    </Button>
                  </div>
                </div>
                {leafNodes.length === 0 ? (
                  <EmptyState title="Nothing to show here" description={filter === "all" ? "This category has no specializations." : "No specialization in this category matches the filter."} />
                ) : (
                  <ul className={CARD_GRID}>{leafNodes.map((n) => cardFor(n))}</ul>
                )}
              </div>
            )}
          </section>
        )}

        {showSaveBar && (
        <div
          className={cn(
            "sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-card/95 p-2.5 shadow-md backdrop-blur",
            state.unsavedCount > 0 ? "border-primary/60" : "border-border",
          )}
        >
          <Button type="button" onClick={state.save} disabled={state.pending || state.invalidCount > 0 || state.changeCount === 0}>
            {state.pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Save data-icon="inline-start" />}
            {state.pending ? "Saving" : "Save changes"}
          </Button>
          <Button type="button" variant="outline" onClick={state.discardAll} disabled={state.pending || state.unsavedCount === 0}>
            <Undo2 data-icon="inline-start" />
            Discard changes
          </Button>
          <p
            role={state.message && !state.message.ok ? "alert" : "status"}
            className={cn("min-w-0 flex-1 text-sm", state.message ? (state.message.ok ? "text-success" : "text-destructive") : "text-muted-foreground")}
          >
            {state.message
              ? state.message.text
              : state.invalidCount > 0
                ? `${state.invalidCount} level${state.invalidCount === 1 ? " is" : "s are"} not a whole number within its maximum. Fix ${state.invalidCount === 1 ? "it" : "them"} to save.`
                : state.changeCount > 0
                  ? `${state.changeCount} unsaved change${state.changeCount === 1 ? "" : "s"}.`
                  : "All changes saved."}
          </p>
        </div>
        )}
      </CardContent>
    </Card>
  );
}
