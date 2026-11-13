import { Skeleton } from '@workspace/ui/components/skeleton';
import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function Loading() {
  return (
    <div className="space-y-5 p-4 sm:p-6" aria-busy="true" aria-live="polite">
      <RouteLoadingState variant="centered" className="min-h-full flex-1" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="border-border bg-card space-y-3 rounded-xl border p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="mt-5 h-9 w-28" />
          </div>
        ))}
      </div>
    </div>
  );
}
