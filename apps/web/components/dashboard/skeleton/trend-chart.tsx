/**
 * Skeleton du graphe de tendance — imite `trend-chart.tsx`.
 * Barres verticales simulées pour évoquer un LineChart 6 mois.
 */
import { Skeleton } from '@workspace/ui/components/skeleton';

export function TrendChartSkeleton() {
  return (
    <div className="border-border bg-card border">
      <div className="border-border flex items-center justify-between border-b px-4 py-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-7 w-24" />
      </div>
      <div className="p-4">
        <div className="flex h-[280px] items-end gap-2" aria-hidden="true">
          {[40, 65, 55, 80, 70, 90].map((h, i) => (
            <Skeleton key={i} className="w-full" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
