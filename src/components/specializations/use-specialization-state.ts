"use client";

import { useMemo, useState, useTransition } from "react";
import { saveSpecializationChangesAction } from "@/actions/specializations";
import type { SpecializationKind, UiNode } from "@/lib/albion/specializations/types";

export type NodeStatus = "saving" | "error" | "invalid" | "unsaved" | "justSaved" | "saved";

/** A level typed into a box: a whole number from 0 to the node's maximum, or null. */
export function parseLevel(raw: string, max: number): number | null {
  if (!/^\d+$/.test(raw.trim())) return null;
  const n = Number(raw);
  return n >= 0 && n <= max ? n : null;
}

const without = <T,>(record: Record<string, T>, ids: Iterable<string>) => {
  const next = { ...record };
  for (const id of ids) delete next[id];
  return next;
};

/**
 * Edits of one kind of specialization (crafting or refining). Typed values are kept as drafts next
 * to the saved levels; only differences count as changes. Saving sends just the changed levels.
 */
export function useSpecializationState(kind: SpecializationKind, nodes: UiNode[], initialSaved: Record<string, number>) {
  const [saved, setSaved] = useState<Record<string, number>>(initialSaved);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [justSaved, setJustSaved] = useState<ReadonlySet<string>>(new Set());
  const [savingIds, setSavingIds] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const derived = useMemo(() => {
    const changes: Record<string, number> = {};
    const invalid: string[] = [];
    for (const [id, raw] of Object.entries(drafts)) {
      const node = byId.get(id);
      if (!node) continue;
      const level = parseLevel(raw, node.maxLevel);
      if (level === null) invalid.push(id);
      else if (level !== (saved[id] ?? 0)) changes[id] = level;
    }
    return { changes, invalid };
  }, [drafts, saved, byId]);

  const dirtyIds = useMemo(() => [...Object.keys(derived.changes), ...derived.invalid], [derived]);

  const savedLevel = (id: string) => saved[id] ?? 0;
  const valueOf = (id: string) => drafts[id] ?? String(savedLevel(id));

  function statusOf(id: string): NodeStatus {
    if (savingIds.has(id)) return "saving";
    if (errors[id]) return "error";
    if (derived.invalid.includes(id)) return "invalid";
    if (id in derived.changes) return "unsaved";
    if (justSaved.has(id)) return "justSaved";
    return "saved";
  }

  function touch(ids: string[]) {
    setErrors((e) => without(e, ids));
    setJustSaved((s) => new Set([...s].filter((id) => !ids.includes(id))));
    setMessage(null);
  }

  function setDraft(id: string, raw: string) {
    setDrafts((d) => (raw === String(savedLevel(id)) ? without(d, [id]) : { ...d, [id]: raw }));
    touch([id]);
  }

  /** Sets several levels at once, each capped at its own maximum. */
  function setMany(ids: string[], level: number) {
    setDrafts((d) => {
      const next = { ...d };
      for (const id of ids) {
        const node = byId.get(id);
        if (!node) continue;
        const capped = Math.min(level, node.maxLevel);
        if (capped === savedLevel(id)) delete next[id];
        else next[id] = String(capped);
      }
      return next;
    });
    touch(ids);
  }

  const undo = (id: string) => {
    setDrafts((d) => without(d, [id]));
    touch([id]);
  };

  const discardAll = () => {
    setDrafts({});
    setErrors({});
    setMessage(null);
  };

  function save() {
    const payload = derived.changes;
    if (derived.invalid.length > 0 || Object.keys(payload).length === 0 || pending) return;
    setSavingIds(new Set(Object.keys(payload)));
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await saveSpecializationChangesAction(kind, payload);
        if (result.ok) {
          setSaved((s) => ({ ...s, ...result.saved }));
          // Keep anything the player kept typing while the request ran.
          setDrafts((d) => without(d, Object.keys(result.saved).filter((id) => parseLevel(d[id] ?? "", byId.get(id)?.maxLevel ?? 0) === result.saved[id])));
          setJustSaved(new Set(Object.keys(result.saved)));
          setErrors({});
          setMessage({ ok: true, text: result.message });
        } else {
          setErrors(result.errors);
          setMessage({ ok: false, text: result.message });
        }
      } catch {
        setMessage({ ok: false, text: "Could not reach the server. Your changes are still here. Try again." });
      } finally {
        setSavingIds(new Set());
      }
    });
  }

  return {
    kind,
    savedLevel,
    valueOf,
    statusOf,
    errorOf: (id: string) => errors[id] ?? null,
    setDraft,
    setMany,
    undo,
    discardAll,
    save,
    pending,
    message,
    dirtyIds,
    /** The valid changed levels, by node id. */
    changes: derived.changes,
    changeCount: Object.keys(derived.changes).length,
    invalidCount: derived.invalid.length,
    /** Everything that differs from what is saved, valid or not. */
    unsavedCount: dirtyIds.length,
  };
}

export type SpecializationState = ReturnType<typeof useSpecializationState>;
