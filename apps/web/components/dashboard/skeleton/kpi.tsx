/**
 * Skeleton d'une carte KPI — imite `components/dashboard/kpi-card.tsx`.
 * Reproduit la structure (label, valeur, tendance) pour minimiser le
 * layout shift quand la vraie carte arrive.
 */
import { Skeleton } from '@workspace/ui/components/skeleton';

export function KpiSkeleton() {
  return (
    <div className="border-border bg-card h-full border p-4">
      <Skeleton className="h-3 w-24" />
      <div className="mt-3 flex items-baseline gap-2">
        <Skeleton className="h-8 w-28" />
        <Skeleton className="h-3 w-12" />
      </div>
      <Skeleton className="mt-2 h-3 w-32" />
    </div>
  );
}
