import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-skeleton";

/** Shown while the dashboard page itself loads (before its own streaming placeholders). */
export default function Loading() {
  return <DashboardPageSkeleton />;
}
