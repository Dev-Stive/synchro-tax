// apps/web/app/[locale]/(app)/o/[organizationId]/dashboard/loading.tsx
import { Skeleton } from '@workspace/ui/components/skeleton';
import { RouteLoadingState } from '@/components/layout/route-loading-state';

/**
 * Skeleton du dashboard — reproduit la structure des KPI + charts
 * pour minimiser le layout shift quand le contenu réel arrive.
 */
export default function DashboardLoading() {
  return (
    <div className="space-y-4 p-4" aria-busy="true" aria-live="polite">
      <RouteLoadingState variant="inline" />

      {/* KPI grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="border-border bg-card border p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-8 w-32" />
            <Skeleton className="mt-2 h-3 w-20" />
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>

      {/* Table */}
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
