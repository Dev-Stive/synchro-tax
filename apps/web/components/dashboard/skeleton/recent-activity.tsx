/**
 * Skeleton de la frise d'activité — imite `recent-activity.tsx`.
 * 10 lignes avec icône, action, acteur, date relative.
 */
import { Skeleton } from '@workspace/ui/components/skeleton';

export function RecentActivitySkeleton() {
  return (
    <div className="border-border bg-card border">
      <div className="border-border flex items-center justify-between border-b px-4 py-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-3 w-20" />
      </div>
      <ul className="divide-border divide-y">
        {Array.from({ length: 10 }).map((_, i) => (
          <li key={i} className="flex items-start gap-3 px-4 py-3">
            <Skeleton className="h-6 w-6 shrink-0 rounded-none" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
            <Skeleton className="h-3 w-16 shrink-0" />
          </li>
        ))}
      </ul>
    </div>
  );
}
