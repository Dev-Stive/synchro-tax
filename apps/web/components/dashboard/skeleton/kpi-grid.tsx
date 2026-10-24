/**
 * Skeleton de la grille KPI — imite `components/dashboard/kpi-grid.tsx`.
 * 4 cartes en responsive (1 / 2 / 4 colonnes).
 */
import { KpiSkeleton } from './kpi';

export function KpiGridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <KpiSkeleton key={i} />
      ))}
    </div>
  );
}
