import { Hammer, Flame, Sparkles, Target, type LucideIcon } from "lucide-react";
import { LinkButton } from "@/components/shared/link-button";

const actions: { label: string; hint: string; href: string; icon: LucideIcon; primary?: boolean }[] = [
  { label: "Start Crafting", hint: "Profit of one item", href: "/crafting-calculator", icon: Hammer },
  { label: "Start Refining", hint: "Profit of one resource", href: "/refining-calculator", icon: Flame },
  { label: "Find Best Focus Profit", hint: "Compare opportunities", href: "/focus-optimizer", icon: Target, primary: true },
  { label: "Update Specs", hint: "Keep your levels current", href: "/specializations", icon: Sparkles },
];

/** The four things people open the app to do. Each goes straight to its page, no steps in between. */
export function QuickActions() {
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {actions.map((a) => (
        <LinkButton
          key={a.href}
          href={a.href}
          variant={a.primary ? "default" : "outline"}
          className="h-auto min-h-12 justify-start gap-2.5 px-3 py-2 text-left whitespace-normal max-sm:h-auto max-sm:min-h-14"
        >
          <a.icon className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-sm leading-tight font-semibold">{a.label}</span>
            <span className={a.primary ? "block text-xs leading-tight opacity-80" : "block text-xs leading-tight text-muted-foreground"}>{a.hint}</span>
          </span>
        </LinkButton>
      ))}
    </nav>
  );
}
