"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search, SearchX, X } from "lucide-react";
import { CategoryBreadcrumbs } from "@/components/equipment/category-breadcrumbs";
import { CategoryCard } from "@/components/equipment/category-card";
import { EquipmentItemCard } from "@/components/equipment/equipment-item-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ItemIcon } from "@/components/specializations/item-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categoryLabel, searchEquipment } from "@/lib/crafting/equipment-search";
import { EQUIPMENT_TREE, isWithin, nodeById, pathTo, sampleImageId } from "@/lib/crafting/equipment-tree";
import { equipmentItemId, optionName, resolveSelection } from "@/lib/crafting/selection";
import type { ItemOption } from "@/lib/crafting/types";

const RESULT_LIMIT = 48;
const CATEGORY_GRID = "grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2";
const ITEM_GRID = "grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2";

/**
 * Visual equipment chooser: search on top, then category cards leading to item cards, with a
 * breadcrumb trail. It works on the item list the page already has, so it makes no requests of its
 * own besides the item pictures, which load lazily.
 *
 * Cards are drawn at the tier and enchantment the form holds, so changing those updates the
 * pictures. Choosing an item only reports its base id; the form decides tier and enchantment.
 */
export function EquipmentPicker({
  options,
  value,
  tier,
  enchant,
  onSelect,
}: {
  options: ItemOption[];
  /** Base id of the selected item, or "" for none. */
  value: string;
  tier: number;
  enchant: number;
  onSelect: (base: string) => void;
}) {
  const selected = options.find((o) => o.b === value);
  const [path, setPath] = useState(selected?.cat ?? "");
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of options) for (const n of pathTo(o.cat)) m.set(n.id, (m.get(n.id) ?? 0) + 1);
    return m;
  }, [options]);

  const crumbs = pathTo(path);
  const node = nodeById(path);
  const children = node ? (node.children ?? null) : EQUIPMENT_TREE;
  const isLeaf = Boolean(node && !node.children);
  const leafItems = useMemo(() => (isLeaf ? options.filter((o) => o.cat === path) : []), [options, isLeaf, path]);
  const searching = query.trim().length > 0;
  const search = useMemo(() => searchEquipment(options, deferred, RESULT_LIMIT), [options, deferred]);

  // Each card shows what choosing it would give: the form keeps the tier when the item has it.
  const card = (o: ItemOption, caption?: string) => {
    const r = resolveSelection(o, tier, enchant, 1);
    return (
      <EquipmentItemCard
        key={o.b}
        name={optionName(o, r.tier)}
        itemId={equipmentItemId(o.b, r.tier, r.enchant)}
        tier={r.tier}
        enchant={r.enchant}
        selected={o.b === value}
        caption={caption}
        onSelect={() => choose(o)}
      />
    );
  };

  function choose(o: ItemOption) {
    onSelect(o.b);
    setPath(o.cat);
    setQuery("");
  }

  const selTier = selected ? resolveSelection(selected, tier, enchant, 1) : null;

  return (
    <div className="space-y-2.5">
      <div
        aria-live="polite"
        className="flex min-h-12 items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-2.5 py-1.5"
      >
        {selected && selTier ? (
          <>
            <ItemIcon item={equipmentItemId(selected.b, selTier.tier, selTier.enchant)} size={36} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                <span className="text-muted-foreground">Selected: </span>
                {optionName(selected, selTier.tier)}{" "}
                <span className="font-mono text-xs text-muted-foreground">
                  T{selTier.tier}.{selTier.enchant}
                </span>
              </p>
              <p className="truncate text-xs text-muted-foreground">{categoryLabel(selected)}</p>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No item selected. Search below or open a category.</p>
        )}
      </div>

      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setQuery("");
            // Enter must not submit the calculator form while searching.
            if (e.key === "Enter") e.preventDefault();
          }}
          placeholder="Search equipment, e.g. Broadsword"
          aria-label="Search equipment by name"
          autoComplete="off"
          spellCheck={false}
          maxLength={60}
          className="pl-8"
        />
      </div>

      {searching ? (
        <section aria-label="Search results" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p role="status" className="text-sm text-muted-foreground">
              {search.total === 0
                ? "No matches"
                : search.total > RESULT_LIMIT
                  ? `Showing the first ${RESULT_LIMIT} of ${search.total} matches. Type more to narrow them down.`
                  : `${search.total} ${search.total === 1 ? "match" : "matches"}`}
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={() => setQuery("")}>
              <X data-icon="inline-start" />
              Clear search
            </Button>
          </div>
          {search.total === 0 ? (
            <EmptyState
              icon={SearchX}
              title={`No equipment matches "${query.trim()}"`}
              description="Check the spelling or try a shorter word. Only equipment from tier 3 up that has a recipe in the game data is listed."
              action={
                <Button type="button" variant="outline" size="sm" onClick={() => setQuery("")}>
                  Browse categories
                </Button>
              }
            />
          ) : (
            <div className={ITEM_GRID}>{search.results.map((o) => card(o, pathTo(o.cat).at(-1)?.label))}</div>
          )}
        </section>
      ) : (
        <section aria-label="Browse equipment" className="space-y-2">
          <CategoryBreadcrumbs path={crumbs} onNavigate={setPath} />
          {children ? (
            <div className={CATEGORY_GRID}>
              {children.map((c) => (
                <CategoryCard
                  key={c.id}
                  label={c.label}
                  sample={sampleImageId(c.sample)}
                  count={counts.get(c.id) ?? 0}
                  containsSelected={Boolean(selected && isWithin(selected.cat, c.id))}
                  onOpen={() => setPath(c.id)}
                />
              ))}
            </div>
          ) : (
            <div className={ITEM_GRID}>{leafItems.map((o) => card(o))}</div>
          )}
        </section>
      )}
    </div>
  );
}
