/**
 * Skeleton des prochaines échéances — imite `upcoming-deadlines.tsx`.
 * 5 lignes (badge + libellé + date).
 */
import { Skeleton } from '@workspace/ui/components/skeleton';

export function UpcomingDeadlinesSkeleton() {
  return (
    <div className="border-border bg-card border">
      <div className="border-border flex items-center justify-between border-b px-4 py-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-3 w-16" />
      </div>
      <ul className="divide-border divide-y">
        {Array.from({ length: 5 }).map((_, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="h-8 w-8 shrink-0" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3 w-48" />
              <Skeleton className="h-2.5 w-32" />
            </div>
            <Skeleton className="h-5 w-14 shrink-0" />
          </li>
        ))}
      </ul>
    </div>
  );
}
