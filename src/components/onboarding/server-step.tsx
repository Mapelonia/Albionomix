import { Check, Info } from "lucide-react";
import { ALBION_SERVERS, type AlbionServer } from "@/config/albion";
import { cn } from "@/lib/utils";

const GAME_NAME: Record<AlbionServer, string> = { americas: "Albion West", asia: "Albion East", europe: "Albion Europe" };

/** The welcome text and the server choice. */
export function ServerStep({ server, onChange }: { server: AlbionServer; onChange: (server: AlbionServer) => void }) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <h2 id="onboarding-title" tabIndex={-1} className="font-heading text-2xl font-semibold tracking-wide outline-none sm:text-3xl">
          Welcome to Albionomix!
        </h2>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Let&apos;s set up your crafting and refining specializations to personalize your Focus calculations.
        </p>
      </div>

      <div role="note" className="flex gap-2.5 rounded-lg border border-primary/50 bg-primary/10 p-3 text-sm">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          <strong className="font-semibold text-primary">Important: </strong>
          <span className="font-medium">You can still change your specs anytime in the Specializations page.</span>
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold">Which Albion server do you play on?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ALBION_SERVERS.map((s) => {
            const selected = s.value === server;
            return (
              <label
                key={s.value}
                className={cn(
                  "relative flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-accent/60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  selected ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border",
                )}
              >
                <input
                  type="radio"
                  name="server"
                  value={s.value}
                  checked={selected}
                  onChange={() => onChange(s.value)}
                  className="sr-only"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{s.label}</span>
                  <span className="block text-xs text-muted-foreground">{GAME_NAME[s.value]}</span>
                </span>
                {selected && (
                  <span aria-hidden="true" className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-3.5" />
                  </span>
                )}
              </label>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">Market prices are never mixed between servers. You can change this later in Settings.</p>
      </fieldset>
    </div>
  );
}
