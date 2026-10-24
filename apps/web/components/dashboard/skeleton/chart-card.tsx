/**
 * Skeleton du wrapper de chart — imite `chart-card.tsx`.
 * En-tête (titre + sous-titre + période) + zone graphique.
 */
import { Skeleton } from '@workspace/ui/components/skeleton';

export function ChartCardSkeleton() {
  return (
    <div className="border-border bg-card border">
      <div className="border-border flex items-center justify-between border-b px-4 py-3">
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-2.5 w-48" />
        </div>
        <Skeleton className="h-7 w-20" />
      </div>
      <div className="p-4">
        <Skeleton className="h-[280px] w-full" />
      </div>
    </div>
  );
}
