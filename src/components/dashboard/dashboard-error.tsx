import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Shown in place of the rankings when they could not be loaded. The rest of the page still works. */
export function DashboardDataError() {
  return (
    <Card className="border-destructive/40" role="alert">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="size-4 text-destructive" aria-hidden="true" />
          Your rankings could not be loaded
        </CardTitle>
        <CardDescription>
          Something went wrong while reading your prices or settings. Your data is safe. Try again in a moment.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3 text-sm">
        <Link href="/dashboard" className="underline underline-offset-4 hover:text-foreground">
          Try again
        </Link>
        <Link href="/market-prices" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
          Open Market Prices
        </Link>
      </CardContent>
    </Card>
  );
}
