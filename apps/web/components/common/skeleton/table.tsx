/**
 * Skeleton de table générique — utilisé par DataTable et par les
 * pages dont le contenu principal est un tableau.
 *
 * ⚠️ Remplace `components/common/table-skeleton.tsx` (ancien chemin).
 *    Supprimer l'ancien fichier après migration.
 */
import { Skeleton } from '@workspace/ui/components/skeleton';

export interface TableSkeletonProps {
  /** Nombre de lignes à simuler (défaut : 6). */
  rows?: number;
  /** Nombre de colonnes à simuler (défaut : 5). */
  cols?: number;
}

export function TableSkeleton({ rows = 6, cols = 5 }: TableSkeletonProps) {
  return (
    <div className="border-border bg-card border" aria-busy="true">
      {/* Header */}
      <div
        className="border-border grid gap-3 border-b px-4 py-3"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-full" />
        ))}
      </div>
      {/* Rows */}
      <div className="divide-border divide-y">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="grid gap-3 px-4 py-3"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((_, c) => (
              <Skeleton key={c} className="h-3 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
