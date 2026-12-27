import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DemoBadge } from "@/components/shared/demo-badge";
import { siteConfig } from "@/config/site";
import { demoCraftingOpportunities } from "@/lib/demo-data";
import { formatSilver } from "@/lib/format";

export function Hero() {
  const preview = demoCraftingOpportunities.slice(0, 3);
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[28rem] bg-[radial-gradient(60%_60%_at_50%_0%,oklch(0.76_0.115_85/0.14),transparent)]"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
        <div className="space-y-6">
          <p className="text-xs font-medium tracking-[0.3em] text-primary uppercase">
            Albion Online crafting analytics
          </p>
          <h1 className="font-heading text-4xl leading-tight font-semibold tracking-wide sm:text-5xl">
            {siteConfig.tagline}
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Albionomix turns your specializations, Focus and market prices into clear
            crafting and refining decisions, tied to your account.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard" className={buttonVariants({ size: "lg", className: "h-10 px-4" })}>
              Open dashboard
              <ArrowRight data-icon="inline-end" />
            </Link>
            <Link
              href="/crafting-calculator"
              className={buttonVariants({ variant: "outline", size: "lg", className: "h-10 px-4" })}
            >
              Try the calculator
            </Link>
          </div>
        </div>

        <Card id="preview" className="shadow-2xl shadow-black/40">
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Top crafting opportunities</p>
              <DemoBadge />
            </div>
            <ul className="divide-y divide-border">
              {preview.map((o) => (
                <li key={o.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium">{o.item}</p>
                    <p className="text-xs text-muted-foreground">
                      {o.tier} · {o.city}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm text-primary tabular-nums">
                      {formatSilver(o.silverPerFocus)}
                    </p>
                    <p className="text-xs text-muted-foreground">silver / Focus</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
