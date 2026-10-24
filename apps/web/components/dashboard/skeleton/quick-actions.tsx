/**
 * Skeleton des actions rapides — imite `quick-actions.tsx`.
 * 4 boutons en grille 2×2 (mobile) / 4×1 (desktop).
 */
import { Skeleton } from '@workspace/ui/components/skeleton';

export function QuickActionsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="border-border bg-card flex items-center gap-2 border p-3">
          <Skeleton className="h-8 w-8 shrink-0 rounded-none" />
          <Skeleton className="h-3 flex-1" />
        </div>
      ))}
    </div>
  );
}
