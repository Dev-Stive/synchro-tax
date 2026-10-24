/**
 * Skeleton du widget fiscal — imite `tax-status-widget.tsx`.
 * En-tête (régime) + ligne d'infos + badge d'état.
 */
import { Skeleton } from '@workspace/ui/components/skeleton';

export function TaxStatusWidgetSkeleton() {
  return (
    <div className="border-border bg-card border p-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-5 w-16" />
      </div>
      <div className="mt-3 space-y-2">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-3 w-52" />
      </div>
      <Skeleton className="mt-4 h-9 w-full" />
    </div>
  );
}
