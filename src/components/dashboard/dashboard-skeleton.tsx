import { Skeleton } from "@/components/shared/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

function ListSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-64 max-w-full" />
      </CardHeader>
      <CardContent className="space-y-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="size-9 shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-8 w-16" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/** Placeholder for the parts of the dashboard that need the rankings. */
export function DashboardDataSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading your rankings" className="space-y-4">
      <span className="sr-only">Loading your rankings…</span>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Card key={i}>
            <CardContent className="space-y-3">
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-3 w-40 max-w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        <ListSkeleton />
        <ListSkeleton />
      </div>
      <ListSkeleton />
    </div>
  );
}

/** Whole-page placeholder for navigation to the dashboard. */
export function DashboardPageSkeleton() {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
      <DashboardDataSkeleton />
    </div>
  );
}
