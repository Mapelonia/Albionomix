import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function CallToAction() {
  return (
    <section className="border-t border-border">
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-20 text-center sm:px-6">
        <h2 className="font-heading text-3xl font-semibold tracking-wide">
          Start with the dashboard
        </h2>
        <p className="text-muted-foreground">
          Explore the preview with demonstration data while the calculation engine and
          live market data are being built.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/dashboard" className={buttonVariants({ size: "lg", className: "h-10 px-4" })}>
            Open dashboard
          </Link>
          <Link
            href="/market-prices"
            className={buttonVariants({ variant: "outline", size: "lg", className: "h-10 px-4" })}
          >
            Browse market prices
          </Link>
        </div>
      </div>
    </section>
  );
}
