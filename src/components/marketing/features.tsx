import { BarChart3, Crosshair, Flame, Hammer, LineChart, Sparkles, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

type Feature = { title: string; description: string; icon: LucideIcon };

const features: Feature[] = [
  {
    title: "Crafting profitability",
    description: "Compare materials, fees and sale prices to see what each craft earns.",
    icon: Hammer,
  },
  {
    title: "Refining profitability",
    description: "Find the refined resources that return the most for your effort.",
    icon: Flame,
  },
  {
    title: "Focus optimization",
    description: "Spend Focus where it earns the most silver per point.",
    icon: Crosshair,
  },
  {
    title: "Personal specializations",
    description: "Track your own crafting and refining levels so results fit your account.",
    icon: Sparkles,
  },
  {
    title: "Market analysis",
    description: "Watch price movements and differences between cities.",
    icon: LineChart,
  },
  {
    title: "Opportunity ranking",
    description: "See the most profitable crafts and refines at a glance.",
    icon: BarChart3,
  },
];

export function Features() {
  return (
    <section id="features" className="border-t border-border bg-card/30">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mb-12 max-w-2xl space-y-3">
          <h2 className="font-heading text-3xl font-semibold tracking-wide">
            Built for Albion&apos;s crafters
          </h2>
          <p className="text-muted-foreground">
            One place for the numbers behind every craft, refine and sale.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <Card key={f.title}>
              <CardContent className="space-y-3">
                <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
                  <f.icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="font-medium">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
