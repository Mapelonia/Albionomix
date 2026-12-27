"use client";

import { SpecializationEditor } from "@/components/specializations/specialization-editor";
import { UnsavedGuard } from "@/components/specializations/unsaved-guard";
import { useSpecializationState } from "@/components/specializations/use-specialization-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { UiNode } from "@/lib/albion/specializations/types";

function TabLabel({ label, unsaved }: { label: string; unsaved: number }) {
  return (
    <>
      {label}
      {unsaved > 0 && (
        <span className="ml-1.5 flex items-center gap-1 rounded-full bg-primary/15 px-1.5 text-xs text-primary">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
          {unsaved}
          <span className="sr-only"> unsaved changes</span>
        </span>
      )}
    </>
  );
}

/**
 * The two tabs of the Specialization Manager. Both editors stay mounted, so switching tabs keeps
 * what was typed, and unsaved changes in either one are counted on its tab and guarded together.
 */
export function SpecializationsView({
  crafting,
  refining,
}: {
  crafting: { nodes: UiNode[]; saved: Record<string, number> };
  refining: { nodes: UiNode[]; saved: Record<string, number> };
}) {
  const craftingState = useSpecializationState("crafting", crafting.nodes, crafting.saved);
  const refiningState = useSpecializationState("refining", refining.nodes, refining.saved);
  const unsaved = craftingState.unsavedCount + refiningState.unsavedCount;

  return (
    <>
      <UnsavedGuard count={unsaved} />
      <Tabs defaultValue="crafting" className="gap-3">
        <TabsList>
          <TabsTrigger value="crafting">
            <TabLabel label="Crafting" unsaved={craftingState.unsavedCount} />
          </TabsTrigger>
          <TabsTrigger value="refining">
            <TabLabel label="Refining" unsaved={refiningState.unsavedCount} />
          </TabsTrigger>
        </TabsList>
        <TabsContent value="crafting" keepMounted>
          <SpecializationEditor nodes={crafting.nodes} state={craftingState} />
        </TabsContent>
        <TabsContent value="refining" keepMounted>
          <SpecializationEditor nodes={refining.nodes} state={refiningState} />
        </TabsContent>
      </Tabs>
    </>
  );
}
