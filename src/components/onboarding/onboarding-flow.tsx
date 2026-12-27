"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Info, Loader2 } from "lucide-react";
import { completeOnboardingAction } from "@/actions/onboarding";
import { ReviewStep } from "@/components/onboarding/review-step";
import { ServerStep } from "@/components/onboarding/server-step";
import { SetupProgress } from "@/components/onboarding/setup-progress";
import { InlineMessage } from "@/components/shared/inline-message";
import { SpecializationEditor } from "@/components/specializations/specialization-editor";
import { UnsavedGuard } from "@/components/specializations/unsaved-guard";
import { useSpecializationState } from "@/components/specializations/use-specialization-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AlbionServer } from "@/config/albion";
import type { UiNode } from "@/lib/albion/specializations/types";

type Kind = { nodes: UiNode[]; saved: Record<string, number> };

/**
 * First-time setup in three steps: server, specializations, review. Everything the player enters
 * is kept in this component, so going back never loses it, and nothing is stored until
 * "Save & Continue".
 */
export function OnboardingFlow({ initialServer, crafting, refining }: { initialServer: AlbionServer; crafting: Kind; refining: Kind }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [server, setServer] = useState<AlbionServer>(initialServer);
  const craftingState = useSpecializationState("crafting", crafting.nodes, crafting.saved);
  const refiningState = useSpecializationState("refining", refining.nodes, refining.saved);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const mounted = useRef(false);

  const invalid = craftingState.invalidCount + refiningState.invalidCount;
  const setCount = craftingState.changeCount + refiningState.changeCount;

  // Move keyboard focus to the new step's heading, but not on first load.
  useEffect(() => {
    if (mounted.current) document.getElementById("onboarding-title")?.focus();
    mounted.current = true;
  }, [step]);

  function finish() {
    if (pending || done || invalid > 0) return;
    setError(null);
    startTransition(async () => {
      const result = await completeOnboardingAction({ server, crafting: craftingState.changes, refining: refiningState.changes }).catch(() => null);
      if (!result) setError("Could not reach the server. Your answers are still here. Try again.");
      else if (!result.ok) setError(result.message);
      else {
        setDone(true);
        router.push("/dashboard");
      }
    });
  }

  return (
    <div className="space-y-3">
      <UnsavedGuard count={done ? 0 : setCount} />
      <SetupProgress current={step} onGo={setStep} />

      <Card>
        <CardContent className="space-y-4">
          {step === 0 && <ServerStep server={server} onChange={setServer} />}

          {/* Always mounted, only hidden, so the category and search the player was in are kept. */}
          <div hidden={step !== 1} className="space-y-3">
            <div className="space-y-1.5">
              <h2 id={step === 1 ? "onboarding-title" : undefined} tabIndex={-1} className="text-lg font-semibold outline-none">
                Your specializations
              </h2>
              <div role="note" className="flex gap-2.5 rounded-lg border border-border bg-muted/40 p-2.5 text-sm">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                <p>
                  <strong className="font-semibold">Not sure about all your specs?</strong> No problem! Leave them at 0 for now. You can
                  update them anytime.
                </p>
              </div>
            </div>
            <Tabs defaultValue="crafting" className="gap-3">
              <TabsList>
                <TabsTrigger value="crafting">Crafting{craftingState.changeCount > 0 && <Count n={craftingState.changeCount} />}</TabsTrigger>
                <TabsTrigger value="refining">Refining{refiningState.changeCount > 0 && <Count n={refiningState.changeCount} />}</TabsTrigger>
              </TabsList>
              <TabsContent value="crafting" keepMounted>
                <SpecializationEditor nodes={crafting.nodes} state={craftingState} showSaveBar={false} />
              </TabsContent>
              <TabsContent value="refining" keepMounted>
                <SpecializationEditor nodes={refining.nodes} state={refiningState} showSaveBar={false} />
              </TabsContent>
            </Tabs>
          </div>

          {step === 2 && (
            <ReviewStep
              server={server}
              craftingNodes={crafting.nodes}
              refiningNodes={refining.nodes}
              crafting={craftingState.changes}
              refining={refiningState.changes}
              onEditServer={() => setStep(0)}
              onEditSpecs={() => setStep(1)}
            />
          )}
        </CardContent>
      </Card>

      {error && <InlineMessage tone="error">{error}</InlineMessage>}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/95 p-2.5 shadow-md backdrop-blur">
        {step > 0 && (
          <Button type="button" variant="outline" onClick={() => setStep(step - 1)} disabled={pending}>
            <ArrowLeft data-icon="inline-start" />
            Back
          </Button>
        )}
        <p role="status" className="min-w-0 flex-1 text-sm text-muted-foreground">
          {step === 1
            ? invalid > 0
              ? `${invalid} level${invalid === 1 ? " is" : "s are"} not a whole number within its maximum. Fix ${invalid === 1 ? "it" : "them"} to continue.`
              : setCount > 0
                ? `${setCount} specialization${setCount === 1 ? "" : "s"} set so far.`
                : "Everything is at 0 so far."
            : ""}
        </p>
        {step < 2 ? (
          <Button type="button" onClick={() => setStep(step + 1)} disabled={step === 1 && invalid > 0}>
            Next
            <ArrowRight data-icon="inline-end" />
          </Button>
        ) : (
          <Button type="button" onClick={finish} disabled={pending || done || invalid > 0}>
            {pending && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Save &amp; Continue
          </Button>
        )}
      </div>
    </div>
  );
}

function Count({ n }: { n: number }) {
  return <span className="ml-1.5 rounded-full bg-primary/15 px-1.5 text-xs text-primary">{n}</span>;
}
